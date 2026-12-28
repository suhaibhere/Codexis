"""Discover Python files without importing the project."""

import os
from pathlib import Path


SKIPPED_DIRECTORIES = {".git", ".venv", "venv", "env", ".env", "__pycache__"}


def find_python_files(root: Path) -> list[Path]:
    """Return sorted Python files, excluding environments and cache directories."""
    root = root.resolve()
    if not root.is_dir():
        raise ValueError(f"Project folder does not exist: {root}")

    def raise_walk_error(error: OSError) -> None:
        raise error

    files = []
    for directory, subdirectories, names in os.walk(root, followlinks=False, onerror=raise_walk_error):
        subdirectories[:] = sorted(
            name for name in subdirectories
            if name not in SKIPPED_DIRECTORIES
            and not (Path(directory) / name / "pyvenv.cfg").is_file()
        )
        for name in sorted(names):
            path = Path(directory) / name
            if name.endswith(".py") and not path.is_symlink():
                files.append(path)
    return sorted(files)
