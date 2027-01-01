"""Turn a dependency graph into JSON-friendly data."""

from pathlib import Path
import tokenize

from .graph import Graph, iter_cycles

MAX_CYCLES = 100
MAX_IMPORT_TEXT = 200
MAX_ADDITIONAL_LINES = 20


def graph_to_dict(root: Path, graph: Graph) -> dict:
    root = root.resolve()
    source_lines: dict[Path, list[str]] = {}

    def name(path: Path) -> str:
        return path.relative_to(root).as_posix()

    def read_lines(path: Path) -> list[str] | None:
        if path not in source_lines:
            try:
                source = (tokenize.open(path) if path.suffix == ".py"
                          else path.open(encoding="utf-8", errors="replace"))
                with source:
                    source_lines[path] = source.read().splitlines()
            except (OSError, UnicodeError, SyntaxError):
                return None
        return source_lines[path]

    def import_text(path: Path, line: int) -> str:
        lines = read_lines(path) or []
        return lines[line - 1][:MAX_IMPORT_TEXT] if 1 <= line <= len(lines) else ""

    def entry(item) -> dict:
        return {"source": name(item.source), "line": item.line, "name": item.name[:MAX_IMPORT_TEXT]}

    cycles = []
    cycle_count = 0
    for cycle in iter_cycles(graph):
        cycle_count += 1
        if len(cycles) < MAX_CYCLES:
            cycles.append([name(path) for path in cycle])
    return {
        "files": [name(path) for path in graph.files],
        "file_lines": {
            name(path): len(lines) for path in graph.files
            if (lines := read_lines(path)) is not None
        },
        "dependencies": [
            {
                "source": name(link.source),
                "target": name(link.target),
                "line": link.line,
                "import_text": import_text(link.source, link.line),
                "additional_lines": list(link.additional_lines[:MAX_ADDITIONAL_LINES]),
                "additional_import_texts": [
                    import_text(link.source, line)
                    for line in link.additional_lines[:MAX_ADDITIONAL_LINES]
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
        "cycles": cycles,
        "cycle_count": cycle_count,
        "errors": [
            {"file": name(error.file), "message": error.message.replace(str(root), ".")}
            for error in graph.errors
        ],
    }
