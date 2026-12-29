import io
import tarfile
import tempfile

import httpx
import pytest

from codexis import github
from codexis.github import ImportFailed, analyze_repository, extract, parse_url


def make_archive(files: dict[str, str], links: dict[str, str] | None = None) -> bytes:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:gz") as tar:
        for name, content in files.items():
            data = content.encode()
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
        for name, target in (links or {}).items():
            info = tarfile.TarInfo(name)
            info.type = tarfile.SYMTYPE
            info.linkname = target
            tar.addfile(info)
    return buffer.getvalue()


def client_returning(status: int, body: bytes = b"") -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(status, content=body)))


def unpack(tmp_path, data: bytes):
    archive = tmp_path / "a.tar.gz"
    archive.write_bytes(data)
    destination = tmp_path / "out"
    return destination, extract(archive, destination)


def test_accepts_repository_links():
    assert parse_url("https://github.com/suhaibhere/Codexis") == ("suhaibhere", "Codexis")
    assert parse_url("https://github.com/a/b.git/") == ("a", "b")


@pytest.mark.parametrize("url", [
    "http://github.com/a/b", "https://github.com.evil.com/a/b", "https://evil.com/a/b",
    "https://github.com@evil.com/a/b", "https://github.com/a", "https://github.com/a/..",
    "https://github.com/a/b/tree/main", "https://github.com/a/b?x=1",
    "https://github.com/a/b\n", "C:\\Users", "file:///etc",
])
def test_rejects_other_input(url):
    with pytest.raises(ImportFailed) as caught:
        parse_url(url)
    assert caught.value.status == 400


def test_unsafe_entries_are_never_written(tmp_path):
    data = make_archive(
        {"top/../../escape.py": "", "top/a/../../b.py": "", "top/c:evil.py": "", "top/ok.py": ""},
        links={"top/link.py": "/etc/passwd"},
    )
    destination, _ = unpack(tmp_path, data)
    assert [path.name for path in destination.rglob("*")] == ["ok.py"]
    assert not (tmp_path / "escape.py").exists()


def test_absolute_names_stay_inside_the_folder(tmp_path):
    destination, _ = unpack(tmp_path, make_archive({"/top/etc/x.py": ""}))
    for path in destination.rglob("*"):
        assert path.resolve().is_relative_to(destination.resolve())


def test_only_needed_files_are_written_and_big_ones_reported(tmp_path, monkeypatch):
    monkeypatch.setattr(github, "MAX_FILE_BYTES", 10)
    data = make_archive({"top/a.py": "", "top/photo.png": "x", "top/big.py": "x" * 11})
    destination, skipped = unpack(tmp_path, data)
    assert [path.name for path in destination.rglob("*")] == ["a.py"]
    assert skipped == [{"file": "big.py", "reason": "larger than 1 MB"}]


@pytest.mark.parametrize("limit", ["MAX_ENTRIES", "MAX_EXTRACTED_BYTES", "MAX_SOURCE_FILES"])
def test_repository_limits(tmp_path, monkeypatch, limit):
    monkeypatch.setattr(github, limit, 1)
    with pytest.raises(ImportFailed) as caught:
        unpack(tmp_path, make_archive({"top/a.py": "abc", "top/b.py": "abc"}))
    assert caught.value.status == 413


def test_download_limit(monkeypatch):
    monkeypatch.setattr(github, "MAX_DOWNLOAD_BYTES", 3)
    with pytest.raises(ImportFailed) as caught:
        analyze_repository("https://github.com/o/r", client_returning(200, b"12345"))
    assert caught.value.status == 413


@pytest.mark.parametrize("github_status, ours", [(404, 404), (429, 429), (403, 429), (500, 502), (302, 502)])
def test_github_errors(github_status, ours):
    with pytest.raises(ImportFailed) as caught:
        analyze_repository("https://github.com/o/r", client_returning(github_status))
    assert caught.value.status == ours


def test_full_analysis_and_cleanup(tmp_path, monkeypatch):
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    data = make_archive({"r-HEAD/a.py": "import b\n", "r-HEAD/b.py": "import a\n",
                         "r-HEAD/bad.py": "def (\n"})
    result = analyze_repository("https://github.com/o/r", client_returning(200, data))
    assert result["cycles"] == [["a.py", "b.py", "a.py"]]
    assert [error["file"] for error in result["errors"]] == ["bad.py"]
    assert str(tmp_path) not in str(result)
    assert list(tmp_path.iterdir()) == []


def test_folder_is_deleted_after_a_failure(tmp_path, monkeypatch):
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_path))
    with pytest.raises(ImportFailed):
        analyze_repository("https://github.com/o/r", client_returning(200, b"not an archive"))
    assert list(tmp_path.iterdir()) == []


def test_slow_analysis_is_stopped(monkeypatch):
    monkeypatch.setattr(github, "ANALYSIS_SECONDS", 0.001)
    with pytest.raises(ImportFailed) as caught:
        analyze_repository("https://github.com/o/r",
                           client_returning(200, make_archive({"t/a.py": ""})))
    assert caught.value.status == 504
