"""Read import statements from Python syntax trees."""

import ast
from dataclasses import dataclass
from pathlib import Path
import tokenize


@dataclass(frozen=True)
class Import:
    file: Path
    line: int
    module: str
    name: str | None = None
    level: int = 0
    type_checking: bool = False


@dataclass(frozen=True)
class ParseError:
    file: Path
    message: str


def extract_imports(path: Path) -> tuple[list[Import], ParseError | None]:
    """Parse a file as data. Never execute its contents."""
    try:
        return _read_imports(path), None
    except RecursionError:
        return [], ParseError(path, "File is nested too deeply to analyze")
    except MemoryError:
        return [], ParseError(path, "File is too complex to analyze")
    except (SyntaxError, ValueError, OSError, LookupError) as error:
        return [], ParseError(path, str(error))


def _read_imports(path: Path) -> list[Import]:
    with tokenize.open(path) as source:
        tree = ast.parse(source.read(), filename=str(path))

    checking_names = set()
    typing_names = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module == "typing" and not node.level:
            checking_names.update(alias.asname or alias.name for alias in node.names
                                  if alias.name == "TYPE_CHECKING")
        elif isinstance(node, ast.Import):
            typing_names.update(alias.asname or alias.name for alias in node.names
                                if alias.name == "typing")

    def checking_condition(node: ast.expr) -> bool | None:
        if isinstance(node, ast.Name) and node.id in checking_names:
            return True
        if (isinstance(node, ast.Attribute) and node.attr == "TYPE_CHECKING"
                and isinstance(node.value, ast.Name) and node.value.id in typing_names):
            return True
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            result = checking_condition(node.operand)
            return None if result is None else not result
        return None

    imports = []

    class ImportVisitor(ast.NodeVisitor):
        def __init__(self):
            self.type_only = False

        def visit_If(self, node):
            condition = checking_condition(node.test)
            previous = self.type_only
            self.type_only = previous or condition is True
            for statement in node.body:
                self.visit(statement)
            self.type_only = previous or condition is False
            for statement in node.orelse:
                self.visit(statement)
            self.type_only = previous

        def visit_Import(self, node):
            for alias in node.names:
                imports.append(Import(path, node.lineno, alias.name, type_checking=self.type_only))

        def visit_ImportFrom(self, node):
            for alias in node.names:
                imports.append(Import(path, node.lineno, node.module or "", alias.name,
                                      node.level, self.type_only))

    ImportVisitor().visit(tree)
    imports.sort(key=lambda item: (item.line, item.module, item.name or ""))
    return imports
