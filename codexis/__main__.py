"""Command-line entry point."""

import argparse
from pathlib import Path
import sys

from .graph import build_graph, find_cycles


def main() -> int:
    parser = argparse.ArgumentParser(description="Map Python file dependencies.")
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
        print(f"  {display(link.source)}:{link.line} -> {display(link.target)}")
    for title, entries in (("External imports", graph.external), ("Unresolved imports", graph.unresolved)):
        print(f"{title}:")
        for entry in entries:
            print(f"  {display(entry.source)}:{entry.line} -> {entry.name}")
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
