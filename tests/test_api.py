from fastapi.testclient import TestClient

from codexis import api

client = TestClient(api.app, base_url="http://127.0.0.1")


def test_health():
    assert client.get("/health").json() == {"status": "ok"}


def test_sample_graph_has_the_cycle():
    data = client.get("/samples/cycle/graph").json()
    assert data["cycles"] == [["a.py", "b.py", "c.py", "a.py"]]
    assert [item["line"] for item in data["dependencies"]] == [1, 1, 1]


def test_script_sample():
    assert client.get("/samples/scripts/graph").json()["cycle_count"] == 1


def test_unknown_sample_is_rejected():
    assert client.get("/samples/other/graph").status_code == 404


def test_bad_link_gives_clear_error():
    response = client.post("/analyze", json={"url": "file:///etc"})
    assert response.status_code == 400
    assert "github.com/owner/repo" in response.json()["detail"]


def test_only_one_analysis_at_a_time():
    with api.analysis_lock:
        response = client.post("/analyze", json={"url": "https://github.com/o/r"})
    assert response.status_code == 429

def test_sample_graph_includes_import_text():
    dependencies = client.get("/samples/cycle/graph").json()["dependencies"]
    assert [item["import_text"] for item in dependencies] == [
        "import b", "import c", "import a"
    ]


def test_import_text_is_limited_and_preserves_additional_lines(tmp_path):
    from codexis.graph import build_graph
    from codexis.serialize import graph_to_dict

    long_line = "import b # " + "x" * 250
    (tmp_path / "a.py").write_text(long_line + "\nimport b\n", encoding="utf-8")
    (tmp_path / "b.py").write_text("", encoding="utf-8")
    link = graph_to_dict(tmp_path, build_graph(tmp_path))["dependencies"][0]
    assert link["import_text"] == long_line[:200]
    assert link["additional_lines"] == [2]
    assert link["additional_import_texts"] == ["import b"]
