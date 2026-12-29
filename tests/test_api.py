from fastapi.testclient import TestClient

from codexis import api

client = TestClient(api.app)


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
