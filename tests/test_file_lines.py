from codexis.graph import build_graph
from codexis.serialize import graph_to_dict


def test_graph_reports_real_file_line_counts(tmp_path):
    (tmp_path / "a.py").write_text("import b\n\n# comment\n", encoding="utf-8")
    (tmp_path / "b.py").write_text("", encoding="utf-8")
    result = graph_to_dict(tmp_path, build_graph(tmp_path))
    assert result["file_lines"] == {"a.py": 3, "b.py": 0}
