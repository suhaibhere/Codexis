"""Resolve static JavaScript and TypeScript module paths."""

import json
from pathlib import Path

from .imports import Import
from .resolve import Resolution
from .tsconfig import PathConfig, mapped_paths, read_config_text

SCRIPT_EXTENSIONS = (".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".mts", ".cts")
NODE_BUILTINS = {
    "assert", "async_hooks", "buffer", "child_process", "cluster", "console",
    "constants", "crypto", "dgram", "diagnostics_channel", "dns", "domain",
    "events", "fs", "http", "http2", "https", "module", "net", "os",
    "path", "perf_hooks", "process", "punycode", "querystring", "readline",
    "repl", "stream", "string_decoder", "timers", "tls", "trace_events",
    "tty", "url", "util", "v8", "vm", "wasi", "worker_threads", "zlib",
    "test", "sqlite",
}


def declared_packages(root: Path, files: list[Path]) -> dict[Path, set[str]]:
    """Read dependency names from package manifests inside the project."""
    manifests = {}
    directories = {root}
    for path in files:
        directories.update(parent for parent in path.parents if parent.is_relative_to(root))
    for directory in sorted(directories):
        manifest = directory / "package.json"
        if not manifest.is_file():
            continue
        try:
            data = json.loads(read_config_text(manifest, "utf-8"))
        except (OSError, ValueError, RecursionError):
            continue
        if not isinstance(data, dict):
            continue
        names = set()
        for key in ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies"):
            if isinstance(data.get(key), dict):
                names.update(data[key])
        manifests[directory] = names
    return manifests


def script_target(root: Path, base: Path, files: set[Path]) -> Path | None:
    base = base.resolve()
    if not base.is_relative_to(root):
        return None
    candidates = [base]
    if base.suffix in {".js", ".mjs", ".cjs"}:
        replacements = {".js": (".ts", ".tsx"), ".mjs": (".mts",), ".cjs": (".cts",)}
        candidates.extend(base.with_suffix(ext) for ext in replacements[base.suffix])
    if base.suffix not in SCRIPT_EXTENSIONS:
        candidates.extend(Path(str(base) + ext) for ext in SCRIPT_EXTENSIONS)
    candidates.extend(base / ("index" + ext) for ext in SCRIPT_EXTENSIONS)
    return next((candidate for candidate in candidates if candidate in files), None)


def resolve_script_import(root: Path, item: Import, files: set[Path],
                          manifests: dict[Path, set[str]],
                          configs: dict[Path, PathConfig] | None = None) -> Resolution:
    name = item.module
    if name.startswith(("./", "../")) or name in {".", ".."}:
        target = script_target(root, item.file.parent / name, files)
        return Resolution("internal", target, name) if target else Resolution("unresolved", name=name)

    for base in mapped_paths(item.file, name, configs or {}):
        target = script_target(root, base, files)
        if target:
            return Resolution("internal", target, name)

    package = "/".join(name.split("/")[:2]) if name.startswith("@") else name.split("/")[0]
    builtin = name.removeprefix("node:").split("/")[0]
    if builtin in NODE_BUILTINS:
        return Resolution("external", name=name)
    for directory in item.file.parents:
        if package in manifests.get(directory, set()):
            return Resolution("external", name=name)
        if directory == root:
            break
    return Resolution("unresolved", name=name)
