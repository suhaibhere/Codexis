"""Resolve imports against the files found in a project."""

import sys
from dataclasses import dataclass
from pathlib import Path

from .imports import Import


@dataclass(frozen=True)
class Resolution:
    kind: str
    target: Path | None = None
    name: str = ""


def module_name(root: Path, path: Path) -> str:
    parts = list(path.relative_to(root).with_suffix("").parts)
    if parts[-1] == "__init__":
        parts.pop()
    if (root / "__init__.py").is_file():
        parts.insert(0, root.name)
    return ".".join(parts)


def build_module_index(root: Path, files: list[Path]) -> dict[str, Path]:
    """Reject ambiguous module names instead of silently choosing a file."""
    index = {}
    for path in files:
        name = module_name(root, path)
        if name in index:
            raise ValueError(f"Ambiguous module {name}: {index[name]} and {path}")
        index[name] = path
    return index


def resolve_import(root: Path, item: Import, index: dict[str, Path]) -> Resolution:
    base = item.module
    if item.level:
        current = module_name(root, item.file).split(".")
        package = current if item.file.name == "__init__.py" else current[:-1]
        if not package or item.level > len(package):
            return Resolution("unresolved", name="." * item.level + base)
        prefix = package[: len(package) - item.level + 1]
        base = ".".join(prefix + ([base] if base else []))

    # A from-import may refer to a submodule or a symbol in the base module.
    if item.name and item.name != "*":
        candidate = f"{base}.{item.name}" if base else item.name
        if candidate in index:
            return Resolution("internal", index[candidate], candidate)
    if base in index:
        return Resolution("internal", index[base], base)
    top = base.split(".")[0]
    local_roots = {name.split(".")[0] for name in index}
    if not item.level and top in sys.stdlib_module_names and top not in local_roots:
        return Resolution("external", name=base)
    return Resolution("unresolved", name=base or "." * item.level)
