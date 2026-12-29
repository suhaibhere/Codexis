"""Turn a dependency graph into JSON-friendly data."""

from pathlib import Path
import tokenize

from .graph import Graph, find_cycles

MAX_CYCLES = 100
MAX_IMPORT_TEXT = 200


def graph_to_dict(root: Path, graph: Graph) -> dict:
    root = root.resolve()
    source_lines: dict[Path, list[str]] = {}

    def name(path: Path) -> str:
        return path.relative_to(root).as_posix()

    def import_text(path: Path, line: int) -> str:
        if path not in source_lines:
            try:
                source = (tokenize.open(path) if path.suffix == ".py"
                          else path.open(encoding="utf-8", errors="replace"))
                with source:
                    source_lines[path] = source.read().splitlines()
            except (OSError, UnicodeError, SyntaxError):
                source_lines[path] = []
        lines = source_lines[path]
        return lines[line - 1][:MAX_IMPORT_TEXT] if 1 <= line <= len(lines) else ""

    def entry(item) -> dict:
        return {"source": name(item.source), "line": item.line, "name": item.name}

    cycles = find_cycles(graph)
    return {
        "files": [name(path) for path in graph.files],
        "dependencies": [
            {
                "source": name(link.source),
                "target": name(link.target),
                "line": link.line,
                "import_text": import_text(link.source, link.line),
                "additional_lines": list(link.additional_lines),
                "additional_import_texts": [
                    import_text(link.source, line) for line in link.additional_lines
                ],
                "inferred": link.inferred,
                "type_checking": link.type_checking,
            }
            for link in graph.links
        ],
        "external": [entry(item) for item in graph.external],
        "unresolved": [entry(item) for item in graph.unresolved],
        "ambiguous": [
            {**entry(item), "candidates": [name(path) for path in item.candidates]}
            for item in graph.ambiguous
        ],
        "cycles": [[name(path) for path in cycle] for cycle in cycles[:MAX_CYCLES]],
        "cycle_count": len(cycles),
        "errors": [
            {"file": name(error.file), "message": error.message.replace(str(root), ".")}
            for error in graph.errors
        ],
    }
