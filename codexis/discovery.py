"""Discover source files without importing the project."""

import os
from pathlib import Path

from .script_resolve import SCRIPT_EXTENSIONS


SKIPPED_DIRECTORIES = {".git", ".venv", "venv", "env", ".env", "__pycache__", "node_modules", "dist", "build", ".next"}


def find_project_files(root: Path, extensions: tuple[str, ...] = (".py", *SCRIPT_EXTENSIONS)) -> list[Path]:
    """Return sorted source files, excluding environments and caches."""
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
            if path.suffix in extensions and not path.is_symlink():
                files.append(path)
    return sorted(files)


def find_python_files(root: Path) -> list[Path]:
    return find_project_files(root, (".py",))
