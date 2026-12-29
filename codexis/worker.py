"""Analyze one folder and print JSON. Run as a separate process so it can be stopped."""

import json
from pathlib import Path
import sys

from .graph import build_graph
from .serialize import graph_to_dict


def main() -> int:
    root = Path(sys.argv[1]).resolve()
    json.dump(graph_to_dict(root, build_graph(root)), sys.stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
