from pathlib import Path

from codexis.graph import build_graph, find_cycles
from codexis.script_imports import extract_script_imports


def write_sources(root: Path, files: dict[str, str]) -> None:
    for name, content in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")


def test_mixed_script_cycle_and_evidence(tmp_path):
    write_sources(tmp_path, {
        "a.js": 'import "./b.js";\n',
        "b.js": 'export { value } from "./c.js";\n',
        "c.ts": 'import "./a.js";\nexport const value: number = 1;\n',
        "other.py": "import os\n",
    })
    graph = build_graph(tmp_path)
    assert not graph.errors
    assert [(link.source.name, link.target.name, link.line) for link in graph.links] == [
        ("a.js", "b.js", 1), ("b.js", "c.ts", 1), ("c.ts", "a.js", 1),
    ]
    assert [[path.name for path in cycle] for cycle in find_cycles(graph)] == [
        ["a.js", "b.js", "c.ts", "a.js"]
    ]
    assert [entry.name for entry in graph.external] == ["os"]


def test_typescript_tsx_and_commonjs_imports(tmp_path):
    write_sources(tmp_path, {
        "view.tsx": 'import type { Props } from "./types";\nconst x = <div />;\n',
        "types.ts": "export type Props = { title: string };\n",
        "loader.cjs": 'const x = require("./thing");\nimport("./view");\n',
        "thing.mjs": "export const x = 1;\n",
        "node_modules/ignored.js": "invalid !!!",
    })
    graph = build_graph(tmp_path)
    assert not graph.errors
    assert {(link.source.name, link.target.name, link.line) for link in graph.links} == {
        ("view.tsx", "types.ts", 1), ("loader.cjs", "thing.mjs", 1),
        ("loader.cjs", "view.tsx", 2),
    }
    assert all(path.name != "ignored.js" for path in graph.files)


def test_declared_external_and_unresolved(tmp_path):
    write_sources(tmp_path, {
        "package.json": '{"dependencies":{"@scope/pkg":"1","react":"1"}}',
        "main.ts": 'import "react";\nimport "@scope/pkg/sub";\nimport "node:fs";\nimport "missing";\nimport "../outside";\n',
    })
    graph = build_graph(tmp_path)
    assert [entry.name for entry in graph.external] == ["react", "@scope/pkg/sub", "node:fs"]
    assert [entry.name for entry in graph.unresolved] == ["missing", "../outside"]


def test_script_syntax_error_does_not_stop_analysis(tmp_path):
    write_sources(tmp_path, {
        "bad.ts": "const x: = ;\n",
        "ok.js": 'import "./target";\n',
        "target.js": "export const x = 1;\n",
    })
    graph = build_graph(tmp_path)
    assert len(graph.errors) == 1
    assert graph.errors[0].file.name == "bad.ts"
    assert len(graph.links) == 1


def test_script_parser_ignores_comments_and_nonliteral_calls(tmp_path):
    write_sources(tmp_path, {"a.js": '// import "./fake";\nconst x = require(name);\nimport("./real");\n'})
    imports, error = extract_script_imports(tmp_path / "a.js")
    assert error is None
    assert [(item.module, item.line) for item in imports] == [("./real", 3)]

def test_typescript_import_require_and_type_query(tmp_path):
    write_sources(tmp_path, {
        "main.ts": 'import X = require("./other");\ntype T = import("./other").T;\n',
        "other.ts": "export type T = number;\n",
    })
    graph = build_graph(tmp_path)
    assert not graph.errors
    assert [(link.target.name, link.line, link.additional_lines) for link in graph.links] == [
        ("other.ts", 1, (2,))
    ]

def test_dotted_script_names_and_tsconfig_aliases(tmp_path):
    write_sources(tmp_path, {
        "tsconfig.json": '{ // aliases\n "compilerOptions": {"baseUrl": ".", "paths": {"@/*": ["src/*"],},}, }',
        "src/main.ts": 'import "./user.service";\nimport "@/lib/util";\n',
        "src/user.service.ts": "", "src/lib/util.ts": "",
    })
    graph = build_graph(tmp_path)
    assert not graph.unresolved
    assert {(link.target.relative_to(tmp_path).as_posix(), link.line) for link in graph.links} == {
        ("src/user.service.ts", 1), ("src/lib/util.ts", 2),
    }


def test_script_type_only_imports_do_not_form_runtime_cycles(tmp_path):
    write_sources(tmp_path, {
        "a.ts": 'import type { B } from "./b";\n',
        "b.ts": 'import "./a";\nexport type B = number;\n',
    })
    graph = build_graph(tmp_path)
    assert next(link for link in graph.links if link.source.name == "a.ts").type_checking
    assert find_cycles(graph) == []


def test_generated_directories_are_skipped(tmp_path):
    write_sources(tmp_path, {
        "src/a.ts": "", "dist/a.js": "", "build/b.py": "", ".next/c.js": "",
    })
    graph = build_graph(tmp_path)
    assert [path.relative_to(tmp_path).as_posix() for path in graph.files] == ["src/a.ts"]


def test_literal_template_imports_without_interpolation(tmp_path):
    tick = chr(96)
    write_sources(tmp_path, {
        "a.js": f'const b = require({tick}./b{tick});\nimport({tick}./b{tick});\nimport({tick}./${{name}}{tick});\n',
        "b.js": "",
    })
    graph = build_graph(tmp_path)
    assert [(link.target.name, link.line, link.additional_lines) for link in graph.links] == [
        ("b.js", 1, (2,))
    ]
    assert not graph.unresolved

def test_dotted_basename_gets_script_extension(tmp_path):
    write_sources(tmp_path, {"main.ts": 'import "./user.service";\n', "user.service.ts": ""})
    graph = build_graph(tmp_path)
    assert [link.target.name for link in graph.links] == ["user.service.ts"]

def test_inline_type_imports_and_exports_are_not_runtime_edges(tmp_path):
    write_sources(tmp_path, {
        "a.ts": 'import { type B } from "./b";\nexport type { B } from "./b";\ntype T = import("./b").B;\n',
        "b.ts": 'import "./a";\nexport type B = number;\n',
    })
    graph = build_graph(tmp_path)
    link = next(link for link in graph.links if link.source.name == "a.ts")
    assert link.type_checking
    assert link.additional_lines == (2, 3)
    assert find_cycles(graph) == []


def test_mixed_type_and_value_import_remains_runtime(tmp_path):
    write_sources(tmp_path, {
        "a.ts": 'import { type B, value } from "./b";\n',
        "b.ts": 'import "./a";\nexport type B = number;\nexport const value = 1;\n',
    })
    graph = build_graph(tmp_path)
    assert not next(link for link in graph.links if link.source.name == "a.ts").type_checking
    assert len(find_cycles(graph)) == 1
