from pathlib import Path


def test_cycle_sample_exists():
    sample = Path(__file__).resolve().parents[1] / "samples" / "cycle"
    assert sorted(path.name for path in sample.glob("*.py")) == ["a.py", "b.py", "c.py"]
