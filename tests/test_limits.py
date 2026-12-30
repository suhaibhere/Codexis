"""Hostile repositories and requests must not exhaust or misuse the local app."""

from fastapi.testclient import TestClient
import httpx
import pytest

from codexis import api, graph as graph_module, serialize
from codexis.github import ImportFailed, analyze_repository, extract
from codexis.graph import build_graph
from test_github import client_returning, make_archive


def write(root, files):
    for name, content in files.items():
        (root / name).write_text(content, encoding="utf-8")


def test_too_many_imports_stops_the_analysis(tmp_path, monkeypatch):
    monkeypatch.setattr(graph_module, "MAX_IMPORTS", 3)
    write(tmp_path, {"a.py": "import x\n" * 4})
    with pytest.raises(graph_module.TooManyImports):
        build_graph(tmp_path)


def test_api_import_reports_too_many_imports():
    data = make_archive({"t/a.py": "import x\n" * 100_001})
    with pytest.raises(ImportFailed) as caught:
        analyze_repository("https://github.com/o/r", client_returning(200, data))
    assert caught.value.status == 413
    assert "imports" in caught.value.message


def test_long_lists_in_the_output_are_capped(tmp_path, monkeypatch):
    monkeypatch.setattr(serialize, "MAX_CYCLES", 1)
    monkeypatch.setattr(serialize, "MAX_ADDITIONAL_LINES", 2)
    write(tmp_path, {"a.py": "import b\n" * 5, "b.py": "import a\n",
                     "c.py": "import d\n", "d.py": "import c\n",
                     "e.py": "import " + "z" * 500 + "\n"})
    data = serialize.graph_to_dict(tmp_path, build_graph(tmp_path))
    assert len(data["cycles"]) == 1 and data["cycle_count"] == 2
    assert max(len(link["additional_lines"]) for link in data["dependencies"]) == 2
    assert len(data["unresolved"][0]["name"]) == 200


def test_oversized_result_is_rejected(monkeypatch):
    from codexis import github
    monkeypatch.setattr(github, "MAX_RESULT_BYTES", 10)
    with pytest.raises(ImportFailed) as caught:
        analyze_repository("https://github.com/o/r",
                           client_returning(200, make_archive({"t/a.py": ""})))
    assert caught.value.status == 413


@pytest.mark.parametrize("name", ["NUL.py", "con.js", "pkg/aux.ts", "a./b.py", ".. /b.py", "a?.py"])
def test_unsafe_windows_names_are_not_written(tmp_path, name):
    archive = tmp_path / "a.tar.gz"
    archive.write_bytes(make_archive({"top/" + name: "", "top/ok.py": ""}))
    extract(archive, tmp_path / "out")
    assert [p.name for p in (tmp_path / "out").rglob("*")] == ["ok.py"]


def test_unknown_host_is_rejected():
    client = TestClient(api.app, base_url="http://attacker.example")
    assert client.get("/health").status_code == 400


def test_plain_text_post_is_not_accepted():
    client = TestClient(api.app, base_url="http://127.0.0.1")
    response = client.post("/analyze", content='{"url": "https://github.com/o/r"}',
                           headers={"content-type": "text/plain"})
    assert response.status_code == 422
