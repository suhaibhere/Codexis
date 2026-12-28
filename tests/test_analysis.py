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
    write_files(tmp_path, {"a.py": "\nimport b\n", "b.py": "import c\n", "c.py": "import a\n"})
    graph = build_graph(tmp_path)
    assert [(l.source.name, l.target.name, l.line) for l in graph.links] == [
        ("a.py", "b.py", 2), ("b.py", "c.py", 1), ("c.py", "a.py", 1)
    ]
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
