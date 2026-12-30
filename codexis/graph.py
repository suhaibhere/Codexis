"""Build dependency links and find cycles with depth-first search."""

from dataclasses import dataclass, field, replace
from pathlib import Path

from .discovery import find_project_files
from .imports import ParseError, extract_imports
from .resolve import build_module_index, resolve_import
from .script_imports import extract_script_imports
from .script_resolve import declared_packages, resolve_script_import
from .tsconfig import load_path_configs


MAX_IMPORTS = 100_000


class TooManyImports(ValueError):
    """The project has more import statements than we are willing to hold in memory."""


@dataclass(frozen=True)
class Link:
    source: Path
    target: Path
    line: int
    inferred: bool = False
    additional_lines: tuple[int, ...] = ()
    type_checking: bool = False


@dataclass(frozen=True)
class OtherImport:
    source: Path
    line: int
    name: str
    candidates: tuple[Path, ...] = ()


@dataclass
class Graph:
    files: list[Path]
    links: list[Link] = field(default_factory=list)
    external: list[OtherImport] = field(default_factory=list)
    unresolved: list[OtherImport] = field(default_factory=list)
    ambiguous: list[OtherImport] = field(default_factory=list)
    errors: list[ParseError] = field(default_factory=list)


def build_graph(root: Path) -> Graph:
    root = root.resolve()
    files = find_project_files(root)
    python_files = [path for path in files if path.suffix == ".py"]
    script_files = set(files) - set(python_files)
    index = build_module_index(root, python_files)
    manifests = declared_packages(root, list(script_files))
    configs = load_path_configs(root, list(script_files))
    graph = Graph(files)
    import_count = 0
    for path in files:
        imports, error = extract_imports(path) if path.suffix == ".py" else extract_script_imports(path)
        if error:
            graph.errors.append(error)
            continue
        import_count += len(imports)
        if import_count > MAX_IMPORTS:
            raise TooManyImports(f"Project has more than {MAX_IMPORTS} imports.")
        for item in imports:
            result = (resolve_import(root, item, index) if path.suffix == ".py"
                      else resolve_script_import(root, item, script_files, manifests, configs))
            if result.kind == "internal" and result.target is not None:
                if path.suffix == ".py" and not result.inferred:
                    parents = []
                    for directory in result.target.parents:
                        initializer = directory / "__init__.py"
                        if initializer in python_files and initializer not in {path, result.target}:
                            parents.append(initializer)
                        if directory == root:
                            break
                    for initializer in reversed(parents):
                        graph.links.append(Link(path, initializer, item.line, type_checking=item.type_checking))
                graph.links.append(Link(path, result.target, item.line, inferred=result.inferred, type_checking=item.type_checking))
            else:
                entry = OtherImport(path, item.line, result.name, result.candidates)
                if result.kind == "external":
                    graph.external.append(entry)
                elif result.kind == "ambiguous":
                    graph.ambiguous.append(entry)
                else:
                    graph.unresolved.append(entry)
    unique = {}
    for link in graph.links:
        key = (link.source, link.target)
        if key not in unique:
            unique[key] = link
        else:
            previous = unique[key]
            lines = sorted({previous.line, *previous.additional_lines, link.line})
            primary = link if previous.type_checking and not link.type_checking else previous
            lines = sorted({*lines, *link.additional_lines} - {primary.line})
            unique[key] = replace(primary, additional_lines=tuple(lines),
                                  inferred=previous.inferred and link.inferred,
                                  type_checking=previous.type_checking and link.type_checking)
    graph.links = list(unique.values())
    return graph


def find_cycles(graph: Graph) -> list[list[Path]]:
    """Return cycles encountered on DFS back edges, including the closing file."""
    return list(iter_cycles(graph))


def iter_cycles(graph: Graph):
    """Yield one cycle at a time, so callers do not have to keep all of them."""
    adjacency = {path: set() for path in graph.files}
    for link in graph.links:
        if not link.type_checking:
            adjacency[link.source].add(link.target)
    finished = set()
    active = {}
    path = []
    for start in graph.files:
        if start in finished:
            continue
        active[start] = 0
        path.append(start)
        stack = [(start, iter(sorted(adjacency[start])))]
        while stack:
            node, neighbors = stack[-1]
            target = next(neighbors, None)
            if target is None:
                stack.pop()
                path.pop()
                del active[node]
                finished.add(node)
            elif target in active:
                yield path[active[target]:] + [target]
            elif target not in finished:
                active[target] = len(path)
                path.append(target)
                stack.append((target, iter(sorted(adjacency[target]))))
