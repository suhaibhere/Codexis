"""Read import statements from Python syntax trees."""

import ast
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Import:
    file: Path
    line: int
    module: str
    name: str | None = None
    level: int = 0


@dataclass(frozen=True)
class ParseError:
    file: Path
    message: str


def extract_imports(path: Path) -> tuple[list[Import], ParseError | None]:
    """Parse a file as data. Never execute its contents."""
    try:
        import tokenize

        with tokenize.open(path) as source:
            tree = ast.parse(source.read(), filename=str(path))
    except (SyntaxError, UnicodeError, OSError, LookupError) as error:
        return [], ParseError(path, str(error))

    imports = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(Import(path, node.lineno, alias.name))
        elif isinstance(node, ast.ImportFrom):
            for alias in node.names:
                imports.append(Import(path, node.lineno, node.module or "", alias.name, node.level))
    imports.sort(key=lambda item: (item.line, item.module, item.name or ""))
    return imports, None
