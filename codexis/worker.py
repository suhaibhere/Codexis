"""Analyze one folder and print JSON. Run as a separate process so it can be stopped."""

import json
from pathlib import Path
import sys

from .graph import TooManyImports, build_graph
from .serialize import graph_to_dict

TOO_MANY_IMPORTS = 3


def main() -> int:
    root = Path(sys.argv[1]).resolve()
    try:
        graph = build_graph(root)
    except TooManyImports:
        return TOO_MANY_IMPORTS
    json.dump(graph_to_dict(root, graph), sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
