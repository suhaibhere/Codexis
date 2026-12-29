"""Read TypeScript path mappings from nearby tsconfig.json files."""

from dataclasses import dataclass
import json
from pathlib import Path
import re


@dataclass(frozen=True)
class PathConfig:
    directory: Path
    base: Path
    base_url: bool
    paths: dict[str, list[str]]


MAX_CONFIG_BYTES = 1_000_000


def read_config_text(path: Path, encoding: str) -> str:
    """Read a project config file, refusing links and oversized files."""
    if path.is_symlink():
        raise ValueError(f"Config file is a symlink: {path}")
    with path.open("rb") as stream:
        data = stream.read(MAX_CONFIG_BYTES + 1)
    if len(data) > MAX_CONFIG_BYTES:
        raise ValueError(f"Config file is too large: {path}")
    return data.decode(encoding)


def read_jsonc(path: Path) -> object:
    text = read_config_text(path, "utf-8-sig")
    # Preserve quoted strings while removing comments and trailing commas.
    tokens = re.compile(r'"(?:\\.|[^"\\])*"|//[^\r\n]*|/\*[\s\S]*?\*/|,(?=\s*[}\]])')
    text = tokens.sub(lambda match: match.group() if match.group().startswith('"') else " ", text)
    return json.loads(text)


def load_path_configs(root: Path, files: list[Path]) -> dict[Path, PathConfig]:
    directories = {root}
    for file in files:
        directories.update(parent for parent in file.parents if parent.is_relative_to(root))
    configs = {}
    for directory in sorted(directories):
        path = directory / "tsconfig.json"
        if not path.is_file():
            continue
        try:
            data = read_jsonc(path)
        except (OSError, ValueError, RecursionError):
            continue
        options = data.get("compilerOptions", {}) if isinstance(data, dict) else {}
        if not isinstance(options, dict):
            continue
        base_url = options.get("baseUrl")
        base = (directory / base_url).resolve() if isinstance(base_url, str) else directory
        paths = options.get("paths", {})
        if not isinstance(paths, dict):
            paths = {}
        paths = {key: values for key, values in paths.items()
                 if isinstance(key, str) and key.count("*") <= 1 and isinstance(values, list)
                 and all(isinstance(value, str) for value in values)}
        configs[directory] = PathConfig(directory, base, isinstance(base_url, str), paths)
    return configs


def mapped_paths(file: Path, name: str, configs: dict[Path, PathConfig]) -> list[Path]:
    config = next((configs[parent] for parent in file.parents if parent in configs), None)
    if config is None:
        return []
    matches = []
    for pattern, targets in config.paths.items():
        if "*" in pattern:
            prefix, suffix = pattern.split("*")
            if not name.startswith(prefix) or not name.endswith(suffix):
                continue
            if len(name) < len(prefix) + len(suffix):
                continue
            middle = name[len(prefix):len(name) - len(suffix) if suffix else None]
            priority = (1, -len(prefix), -len(suffix))
        elif pattern == name:
            middle = ""
            priority = (0, 0, 0)
        else:
            continue
        matches.append((priority, [config.base / target.replace("*", middle) for target in targets]))
    if matches:
        return min(matches, key=lambda match: match[0])[1]
    return [config.base / name] if config.base_url else []
