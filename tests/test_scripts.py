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
