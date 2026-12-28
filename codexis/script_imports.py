"""Extract static JavaScript and TypeScript module references with Tree-sitter."""

from pathlib import Path

from .imports import Import, ParseError


def extract_script_imports(path: Path) -> tuple[list[Import], ParseError | None]:
    try:
        from tree_sitter import Language, Parser
        import tree_sitter_javascript
        import tree_sitter_typescript

        if path.suffix in {".ts", ".mts", ".cts"}:
            language = tree_sitter_typescript.language_typescript()
        elif path.suffix == ".tsx":
            language = tree_sitter_typescript.language_tsx()
        else:
            language = tree_sitter_javascript.language()
        parser = Parser(Language(language))
        source = path.read_bytes()
        tree = parser.parse(source)
    except ImportError as error:
        raise ValueError("Tree-sitter packages are missing. Install the project dependencies with pip install -e .") from error
    except (OSError, UnicodeError) as error:
        return [], ParseError(path, str(error))

    if tree.root_node.has_error:
        pending = [tree.root_node]
        while pending:
            node = pending.pop()
            if node.type == "ERROR" or node.is_missing:
                return [], ParseError(path, f"Syntax error at line {node.start_point.row + 1}")
            pending.extend(reversed(node.children))
        return [], ParseError(path, "Syntax error")

    imports = []
    pending = [(tree.root_node, False)]
    while pending:
        node, type_only = pending.pop()
        if node.type in {"type_alias_declaration", "type_annotation", "interface_declaration"}:
            type_only = True
        if node.type in {"import_statement", "export_statement"}:
            if any(child.type == "type" for child in node.children):
                type_only = True
            else:
                clause = next((child for child in node.named_children
                               if child.type in {"import_clause", "export_clause"}), None)
                if clause:
                    specs = []
                    scan = [clause]
                    while scan:
                        part = scan.pop()
                        if part.type in {"import_specifier", "export_specifier"}:
                            specs.append(part)
                        elif part.type in {"identifier", "namespace_import"}:
                            specs.append(part)
                        else:
                            scan.extend(part.named_children)
                    if specs and all(any(c.type == "type" for c in spec.children) for spec in specs):
                        type_only = True
        literal = None
        if node.type in {"import_statement", "export_statement", "import_require_clause"}:
            literal = node.child_by_field_name("source")
        elif node.type == "call_expression":
            function = node.child_by_field_name("function")
            arguments = node.child_by_field_name("arguments")
            if function and arguments:
                function_text = source[function.start_byte:function.end_byte]
                if function_text in {b"require", b"import"}:
                    children = arguments.named_children
                    if len(children) == 1:
                        literal = children[0]
        if literal and (literal.type == "string" or
                        (literal.type == "template_string" and
                         not any(child.type == "template_substitution" for child in literal.named_children))):
            raw = source[literal.start_byte:literal.end_byte]
            # Escaped JavaScript strings need JavaScript-specific decoding.
            if len(raw) >= 2 and b"\\" not in raw:
                try:
                    name = raw[1:-1].decode("utf-8")
                except UnicodeDecodeError:
                    return [], ParseError(path, "Invalid UTF-8 in module specifier")
                imports.append(Import(path, node.start_point.row + 1, name, type_checking=type_only))
        pending.extend((child, type_only) for child in reversed(node.named_children))
    return imports, None
