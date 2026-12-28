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
    inferred: bool = False
    candidates: tuple[Path, ...] = ()


def module_name(root: Path, path: Path) -> str:
    source_root = root / "src" if path.is_relative_to(root / "src") else root
    parts = list(path.relative_to(source_root).with_suffix("").parts)
    if parts[-1] == "__init__":
        parts.pop()
    if source_root == root and (root / "__init__.py").is_file():
        parts.insert(0, root.name)
    return ".".join(parts)


class ModuleIndex(dict[str, Path]):
    def __init__(self):
        super().__init__()
        self.ambiguous: dict[str, tuple[Path, ...]] = {}


def build_module_index(root: Path, files: list[Path]) -> ModuleIndex:
    """Keep collisions separate so no import silently selects a candidate."""
    groups = {}
    for path in files:
        name = module_name(root, path)
        groups.setdefault(name, []).append(path)
        if path.is_relative_to(root / "src") and name:
            groups.setdefault("src." + name, []).append(path)
    index = ModuleIndex()
    for name, paths in groups.items():
        if len(paths) == 1:
            index[name] = paths[0]
        else:
            index.ambiguous[name] = tuple(sorted(paths))
    return index


def ambiguous_resolution(name: str, index: ModuleIndex) -> Resolution | None:
    parts = name.split(".")
    for count in range(1, len(parts) + 1):
        prefix = ".".join(parts[:count])
        if prefix in index.ambiguous:
            return Resolution("ambiguous", name=prefix, candidates=index.ambiguous[prefix])
    return None


def resolve_import(root: Path, item: Import, index: ModuleIndex) -> Resolution:
    base = item.module
    if item.level:
        current = module_name(root, item.file).split(".")
        package = current if item.file.name == "__init__.py" else current[:-1]
        if not package or item.level > len(package):
            return Resolution("unresolved", name="." * item.level + base)
        prefix = package[: len(package) - item.level + 1]
        base = ".".join(prefix + ([base] if base else []))

    candidate_name = f"{base}.{item.name}" if base and item.name and item.name != "*" else base
    ambiguity = ambiguous_resolution(candidate_name, index)
    if ambiguity:
        return ambiguity

    if not item.level and base.isidentifier() and item.file.parent != root:
        sibling = item.file.parent / (base + ".py")
        if not (item.file.parent / "__init__.py").exists() and sibling in index.values():
            if index.get(base) != sibling:
                return Resolution("internal", sibling, base, inferred=True)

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
