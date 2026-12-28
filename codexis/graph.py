"""Build dependency links and find cycles with depth-first search."""

from dataclasses import dataclass, field
from pathlib import Path

from .discovery import find_python_files
from .imports import ParseError, extract_imports
from .resolve import build_module_index, resolve_import


@dataclass(frozen=True)
class Link:
    source: Path
    target: Path
    line: int


@dataclass(frozen=True)
class OtherImport:
    source: Path
    line: int
    name: str


@dataclass
class Graph:
    files: list[Path]
    links: list[Link] = field(default_factory=list)
    external: list[OtherImport] = field(default_factory=list)
    unresolved: list[OtherImport] = field(default_factory=list)
    errors: list[ParseError] = field(default_factory=list)


def build_graph(root: Path) -> Graph:
    root = root.resolve()
    files = find_python_files(root)
    index = build_module_index(root, files)
    graph = Graph(files)
    for path in files:
        imports, error = extract_imports(path)
        if error:
            graph.errors.append(error)
            continue
        for item in imports:
            result = resolve_import(root, item, index)
            if result.kind == "internal" and result.target is not None:
                graph.links.append(Link(path, result.target, item.line))
            else:
                entry = OtherImport(path, item.line, result.name)
                if result.kind == "external":
                    graph.external.append(entry)
                else:
                    graph.unresolved.append(entry)
    return graph


def find_cycles(graph: Graph) -> list[list[Path]]:
    """Return cycles encountered on DFS back edges, including the closing file."""
    adjacency = {path: set() for path in graph.files}
    for link in graph.links:
        adjacency[link.source].add(link.target)
    finished = set()
    active = {}
    path = []
    cycles = []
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
                cycles.append(path[active[target]:] + [target])
            elif target not in finished:
                active[target] = len(path)
                path.append(target)
                stack.append((target, iter(sorted(adjacency[target]))))
    return cycles
