"""Command-line entry point."""

import argparse
from pathlib import Path
import sys

from .graph import build_graph, find_cycles


def main() -> int:
    parser = argparse.ArgumentParser(description="Map Python, JavaScript and TypeScript file dependencies.")
    parser.add_argument("project", type=Path, help="project folder to analyze")
    args = parser.parse_args()
    root = args.project.resolve()
    try:
        graph = build_graph(root)
    except (ValueError, OSError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2

    def display(path: Path) -> str:
        return path.relative_to(root).as_posix()

    print(f"Files: {len(graph.files)}")
    print("Dependencies:")
    for link in graph.links:
        labels = []
        if link.inferred:
            labels.append("inferred")
        if link.type_checking:
            labels.append("TYPE_CHECKING")
        if link.additional_lines:
            labels.append("also lines " + ", ".join(map(str, link.additional_lines)))
        label = "".join(f" [{value}]" for value in labels)
        print(f"  {display(link.source)}:{link.line} -> {display(link.target)}{label}")
    for title, entries in (("External imports", graph.external), ("Unresolved imports", graph.unresolved)):
        print(f"{title}:")
        for entry in entries:
            print(f"  {display(entry.source)}:{entry.line} -> {entry.name}")
    print("Ambiguous imports:")
    for entry in graph.ambiguous:
        candidates = ", ".join(display(path) for path in entry.candidates)
        print(f"  {display(entry.source)}:{entry.line} -> {entry.name} ({candidates})")
    print("Cycles:")
    cycles = find_cycles(graph)
    for cycle in cycles:
        print("  " + " -> ".join(display(path) for path in cycle))
    if not cycles:
        print("  None")
    for error in graph.errors:
        print(f"Error: {display(error.file)}: {error.message}", file=sys.stderr)
    return 1 if graph.errors else 0


if __name__ == "__main__":
    sys.exit(main())
