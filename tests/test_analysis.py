from pathlib import Path

from codexis.discovery import find_python_files
from codexis.graph import build_graph, find_cycles
from codexis.imports import extract_imports
from codexis.resolve import build_module_index, resolve_import


def write_files(root: Path, files: dict[str, str]) -> None:
    for name, content in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")


def test_discovery_skips_excluded_directories(tmp_path):
    write_files(tmp_path, {
        "a.py": "", "pkg/b.py": "", "readme.txt": "",
        ".git/ignored.py": "", ".venv/ignored.py": "",
        "venv/ignored.py": "", "env/ignored.py": "", "__pycache__/ignored.py": "",
    })
    assert [p.relative_to(tmp_path).as_posix() for p in find_python_files(tmp_path)] == [
        "a.py", "pkg/b.py"
    ]


def test_extract_imports_with_lines_and_relative_levels(tmp_path):
    write_files(tmp_path, {"pkg/a.py": "import os as operating, sys\nfrom pkg import b\nfrom . import c\nfrom ..other import thing\n"})
    imports, error = extract_imports(tmp_path / "pkg/a.py")
    assert error is None
    assert [(i.line, i.module, i.name, i.level) for i in imports] == [
        (1, "os", None, 0), (1, "sys", None, 0),
        (2, "pkg", "b", 0), (3, "", "c", 1), (4, "other", "thing", 2),
    ]


def test_resolution_distinguishes_internal_external_unresolved(tmp_path):
    write_files(tmp_path, {
        "pkg/__init__.py": "", "pkg/a.py": "from . import b\nimport os\nimport missing_xyz\nfrom .b import value\nfrom .. import nope\n",
        "pkg/b.py": "value = 1\n",
    })
    files = find_python_files(tmp_path)
    index = build_module_index(tmp_path, files)
    imports, _ = extract_imports(tmp_path / "pkg/a.py")
    resolved = [resolve_import(tmp_path, item, index) for item in imports]
    assert [r.kind for r in resolved] == ["internal", "external", "unresolved", "internal", "unresolved"]
    assert resolved[0].target == resolved[3].target == tmp_path / "pkg/b.py"


def test_cycle_and_evidence(tmp_path):
    write_files(tmp_path, {"a.py": "\nimport b\nimport b\n", "b.py": "import c\n", "c.py": "import a\n"})
    graph = build_graph(tmp_path)
    assert [(l.source.name, l.target.name, l.line) for l in graph.links] == [
        ("a.py", "b.py", 2), ("b.py", "c.py", 1), ("c.py", "a.py", 1)
    ]
    assert graph.links[0].additional_lines == (3,)
    assert [[p.name for p in cycle] for cycle in find_cycles(graph)] == [
        ["a.py", "b.py", "c.py", "a.py"]
    ]


def test_acyclic_and_syntax_error_continue(tmp_path):
    write_files(tmp_path, {"a.py": "import b\n", "b.py": "", "broken.py": "def (\n"})
    graph = build_graph(tmp_path)
    assert find_cycles(graph) == []
    assert len(graph.errors) == 1
    assert graph.errors[0].file.name == "broken.py"
    assert len(graph.links) == 1


def test_analyzed_code_is_never_executed(tmp_path):
    write_files(tmp_path, {"danger.py": "raise RuntimeError('must not execute')\n"})
    assert not build_graph(tmp_path).errors

def test_cli_reports_errors_and_continues(tmp_path):
    import subprocess
    import sys

    write_files(tmp_path, {"a.py": "import os\n", "broken.py": "def (\n"})
    result = subprocess.run(
        [sys.executable, "-m", "codexis", str(tmp_path)],
        capture_output=True, text=True, check=False,
    )
    assert result.returncode == 1
    assert "External imports:" in result.stdout
    assert "a.py:1 -> os" in result.stdout
    assert "broken.py" in result.stderr


def test_cli_rejects_missing_folder(tmp_path):
    import subprocess
    import sys

    result = subprocess.run(
        [sys.executable, "-m", "codexis", str(tmp_path / "missing")],
        capture_output=True, text=True, check=False,
    )
    assert result.returncode == 2
    assert "Project folder does not exist" in result.stderr


def test_discovery_skips_named_virtual_environment(tmp_path):
    write_files(tmp_path, {"custom/pyvenv.cfg": "", "custom/hidden.py": "", "a.py": ""})
    assert [p.name for p in find_python_files(tmp_path)] == ["a.py"]

def test_src_layout_from_import_resolves_package(tmp_path):
    write_files(tmp_path, {
        "src/app/__init__.py": "",
        "main.py": "from app import b\n",
    })
    graph = build_graph(tmp_path)
    assert [(link.source, link.target) for link in graph.links] == [
        (tmp_path / "main.py", tmp_path / "src/app/__init__.py")
    ]

def test_sibling_import_without_package_is_inferred(tmp_path):
    write_files(tmp_path, {"folder/a.py": "import b\n", "folder/b.py": ""})
    graph = build_graph(tmp_path)
    assert len(graph.links) == 1
    assert graph.links[0].target == tmp_path / "folder/b.py"
    assert graph.links[0].inferred is True

def test_dotted_import_also_links_package_initializer(tmp_path):
    write_files(tmp_path, {
        "main.py": "import pkg.x\n", "pkg/__init__.py": "", "pkg/x.py": "",
    })
    graph = build_graph(tmp_path)
    assert {(link.source, link.target, link.line) for link in graph.links} == {
        (tmp_path / "main.py", tmp_path / "pkg/__init__.py", 1),
        (tmp_path / "main.py", tmp_path / "pkg/x.py", 1),
    }

def test_repeated_imports_produce_one_link(tmp_path):
    write_files(tmp_path, {"a.py": "import b\nimport b\n", "b.py": ""})
    graph = build_graph(tmp_path)
    assert len(graph.links) == 1
    assert graph.links[0].line == 1

def test_type_checking_imports_are_labeled_and_not_runtime_cycles(tmp_path):
    write_files(tmp_path, {
        "a.py": "from typing import TYPE_CHECKING\nif TYPE_CHECKING:\n    import b\n",
        "b.py": "import a\n",
    })
    graph = build_graph(tmp_path)
    link = next(link for link in graph.links if link.source.name == "a.py")
    assert link.type_checking is True
    assert find_cycles(graph) == []

def test_type_checking_aliases_and_runtime_import_share_link(tmp_path):
    write_files(tmp_path, {
        "a.py": "import typing as t\nfrom typing import TYPE_CHECKING as TC\nif t.TYPE_CHECKING:\n    import b\nif not TC:\n    import b\n",
        "b.py": "import a\n",
    })
    graph = build_graph(tmp_path)
    link = next(link for link in graph.links if link.source.name == "a.py")
    assert link.type_checking is False
    assert link.line == 6
    assert link.additional_lines == (4,)
    assert len(find_cycles(graph)) == 1


def test_src_layout_submodule_and_package_links(tmp_path):
    write_files(tmp_path, {
        "src/app/__init__.py": "", "src/app/b.py": "",
        "main.py": "from app import b\n",
    })
    graph = build_graph(tmp_path)
    assert {link.target for link in graph.links} == {
        tmp_path / "src/app/__init__.py", tmp_path / "src/app/b.py"
    }

def test_inferred_sibling_takes_precedence_in_nonpackage_folder(tmp_path):
    write_files(tmp_path, {"b.py": "", "folder/a.py": "import b\n", "folder/b.py": ""})
    graph = build_graph(tmp_path)
    assert [(link.target, link.inferred) for link in graph.links] == [
        (tmp_path / "folder/b.py", True)
    ]

def test_ambiguous_module_is_reported_without_stopping_analysis(tmp_path):
    write_files(tmp_path, {
        "foo.py": "", "foo/__init__.py": "", "ok.py": "",
        "main.py": "import foo\nimport ok\n",
    })
    graph = build_graph(tmp_path)
    assert [(link.source.name, link.target.name) for link in graph.links] == [("main.py", "ok.py")]
    assert len(graph.ambiguous) == 1
    entry = graph.ambiguous[0]
    assert (entry.source.name, entry.line, entry.name) == ("main.py", 1, "foo")
    assert set(entry.candidates) == {tmp_path / "foo.py", tmp_path / "foo/__init__.py"}

def test_src_layout_accepts_both_import_spellings(tmp_path):
    write_files(tmp_path, {
        "src/app/__init__.py": "", "src/app/x.py": "",
        "main.py": "from app import x\nfrom src.app import x\n",
    })
    graph = build_graph(tmp_path)
    link = next(link for link in graph.links if link.target == tmp_path / "src/app/x.py")
    assert (link.line, link.additional_lines) == (1, (2,))
    assert not graph.unresolved


def test_from_import_can_infer_sibling(tmp_path):
    write_files(tmp_path, {"folder/a.py": "from b import y\n", "folder/b.py": "y = 1\n"})
    graph = build_graph(tmp_path)
    assert [(link.target, link.inferred) for link in graph.links] == [(tmp_path / "folder/b.py", True)]


def test_project_root_import_is_not_inferred(tmp_path):
    write_files(tmp_path, {"a.py": "import b\n", "b.py": ""})
    graph = build_graph(tmp_path)
    assert [(link.target, link.inferred) for link in graph.links] == [(tmp_path / "b.py", False)]
