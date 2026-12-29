"""Untrusted input must not stop a run or pull in files through links."""

from pathlib import Path

from codexis.graph import build_graph


def write_files(root: Path, files: dict[str, str]) -> None:
    for name, content in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")


def assert_bad_file_reported(root: Path, bad: str) -> None:
    graph = build_graph(root)
    assert [error.file.name for error in graph.errors] == [bad]
    assert [(link.source.name, link.target.name) for link in graph.links] == [("ok.py", "target.py")]


GOOD = {"ok.py": "import target\n", "target.py": ""}


def test_very_long_expression_is_reported(tmp_path):
    write_files(tmp_path, {**GOOD, "deep.py": "x = " + "+".join(["1"] * 100_000) + "\n"})
    assert_bad_file_reported(tmp_path, "deep.py")


def test_very_long_elif_chain_is_reported(tmp_path):
    chain = "if x:\n    pass\n" + "elif x:\n    pass\n" * 5_000
    write_files(tmp_path, {**GOOD, "chain.py": chain})
    assert_bad_file_reported(tmp_path, "chain.py")


def test_null_byte_is_reported(tmp_path):
    write_files(tmp_path, {**GOOD, "null.py": "x = 1\0\n"})
    assert_bad_file_reported(tmp_path, "null.py")


def test_deeply_nested_config_files_are_ignored(tmp_path):
    nested = "[" * 100_000 + "]" * 100_000
    write_files(tmp_path, {"package.json": nested, "tsconfig.json": nested,
                           "a.ts": 'import "./b";\n', "b.ts": ""})
    assert len(build_graph(tmp_path).links) == 1


def test_oversized_config_files_are_ignored(tmp_path):
    big = '{"dependencies": {"left-pad": "1"}, "x": "' + "a" * 1_100_000 + '"}'
    write_files(tmp_path, {"package.json": big, "a.js": 'import "left-pad";\n'})
    graph = build_graph(tmp_path)
    assert [entry.name for entry in graph.unresolved] == ["left-pad"]


def test_symlinked_config_files_are_not_followed(tmp_path, monkeypatch):
    # Simulated, so the test also runs on Windows without symlink permission.
    write_files(tmp_path, {
        "package.json": '{"dependencies": {"left-pad": "1"}}',
        "tsconfig.json": '{"compilerOptions": {"paths": {"@/*": ["./*"]}}}',
        "a.ts": 'import "left-pad";\nimport "@/b";\n',
        "b.ts": "",
    })
    real = Path.is_symlink
    monkeypatch.setattr(Path, "is_symlink",
                        lambda self: self.name in {"package.json", "tsconfig.json"} or real(self))
    graph = build_graph(tmp_path)
    assert graph.links == []
    assert [entry.name for entry in graph.unresolved] == ["left-pad", "@/b"]
