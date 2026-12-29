"""Turn a dependency graph into JSON-friendly data."""

from pathlib import Path

from .graph import Graph, find_cycles

MAX_CYCLES = 100


def graph_to_dict(root: Path, graph: Graph) -> dict:
    root = root.resolve()

    def name(path: Path) -> str:
        return path.relative_to(root).as_posix()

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
                "additional_lines": list(link.additional_lines),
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
            # Parser messages can contain the full temporary path, so remove it.
            {"file": name(error.file), "message": error.message.replace(str(root), ".")}
            for error in graph.errors
        ],
    }
