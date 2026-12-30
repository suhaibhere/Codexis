"""Download a public GitHub repository and analyze it without running any of it."""

import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tarfile
import tempfile
import time

import httpx

from .script_resolve import SCRIPT_EXTENSIONS
from .worker import TOO_MANY_IMPORTS

MAX_DOWNLOAD_BYTES = 20_000_000
MAX_EXTRACTED_BYTES = 100_000_000
MAX_ENTRIES = 20_000
MAX_SOURCE_FILES = 2_000
MAX_FILE_BYTES = 1_000_000
DOWNLOAD_SECONDS = 60
ANALYSIS_SECONDS = 60
MAX_RESULT_BYTES = 10_000_000

# Names Windows treats as devices, with or without an extension.
RESERVED_NAMES = {"con", "prn", "aux", "nul",
                  *(f"{device}{number}" for device in ("com", "lpt") for number in range(1, 10))}

# Only these are written to disk. Everything else in the archive is ignored.
SOURCE_SUFFIXES = {".py", *SCRIPT_EXTENSIONS}
CONFIG_NAMES = {"package.json", "tsconfig.json", "pyvenv.cfg"}

URL_PATTERN = re.compile(
    r"https://github\.com/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/([A-Za-z0-9._-]{1,100})/?"
)


def unsafe_part(part: str) -> bool:
    return (
        part == ".."
        or part.endswith((".", " "))
        or any(character in '<>:"|?*\\' or ord(character) < 32 for character in part)
        or part.split(".")[0].strip().lower() in RESERVED_NAMES
    )


class ImportFailed(Exception):
    """A problem that is safe to show to the person using the API."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def parse_url(url: str) -> tuple[str, str]:
    match = URL_PATTERN.fullmatch(url)
    if match:
        owner, repo = match.group(1), match.group(2).removesuffix(".git")
        if repo not in {"", ".", ".."}:
            return owner, repo
    raise ImportFailed(400, "Use a link like https://github.com/owner/repo")


def download(owner: str, repo: str, target: Path, client: httpx.Client) -> None:
    url = f"https://codeload.github.com/{owner}/{repo}/tar.gz/HEAD"
    deadline = time.monotonic() + DOWNLOAD_SECONDS
    try:
        with client.stream("GET", url, follow_redirects=False) as response:
            if response.status_code == 404:
                raise ImportFailed(404, "Repository not found. It may be private, empty or misspelled.")
            if response.status_code in {403, 429}:
                raise ImportFailed(429, "GitHub is limiting requests. Try again later.")
            if response.status_code != 200:
                raise ImportFailed(502, f"GitHub returned status {response.status_code}.")
            size = 0
            with target.open("wb") as output:
                for chunk in response.iter_bytes():
                    size += len(chunk)
                    if size > MAX_DOWNLOAD_BYTES:
                        raise ImportFailed(413, "Repository download is larger than 20 MB.")
                    if time.monotonic() > deadline:
                        raise ImportFailed(504, "Download took too long.")
                    output.write(chunk)
    except httpx.TimeoutException as error:
        raise ImportFailed(504, "Download took too long.") from error
    except httpx.HTTPError as error:
        raise ImportFailed(502, "Could not reach GitHub.") from error


def extract(archive: Path, destination: Path) -> list[dict]:
    """Write the needed regular files into destination. Return the files skipped."""
    skipped = []
    entries = total = sources = 0
    destination.mkdir()
    try:
        with tarfile.open(archive, "r|gz") as tar:
            for member in tar:
                entries += 1
                total += member.size
                if entries > MAX_ENTRIES:
                    raise ImportFailed(413, f"Repository has more than {MAX_ENTRIES} entries.")
                if total > MAX_EXTRACTED_BYTES:
                    raise ImportFailed(413, "Repository is larger than 100 MB when unpacked.")
                # Links and special files are never written.
                if not member.isreg():
                    continue
                # GitHub puts everything inside one top folder. Remove it.
                parts = PurePosixPath(member.name).parts[1:]
                if not parts or any(unsafe_part(part) for part in parts):
                    continue
                name = "/".join(parts)
                is_source = PurePosixPath(name).suffix in SOURCE_SUFFIXES
                if not is_source and parts[-1] not in CONFIG_NAMES:
                    continue
                if member.size > MAX_FILE_BYTES:
                    skipped.append({"file": name, "reason": "larger than 1 MB"})
                    continue
                sources += is_source
                if sources > MAX_SOURCE_FILES:
                    raise ImportFailed(413, f"Repository has more than {MAX_SOURCE_FILES} source files.")
                try:
                    # The "data" filter also rejects paths that leave the folder.
                    tar.extract(member.replace(name=name), destination, filter="data")
                except (tarfile.FilterError, OSError):
                    skipped.append({"file": name, "reason": "could not be saved safely"})
    except (tarfile.TarError, EOFError, OSError) as error:
        raise ImportFailed(502, "The downloaded archive could not be read.") from error
    return skipped


def run_analysis(folder: Path) -> dict:
    package_parent = Path(__file__).resolve().parent.parent
    # Write to a file so a huge result is never read into this process.
    output_path = folder.parent.parent / "result.json"
    try:
        with output_path.open("wb") as output:
            result = subprocess.run(
                [sys.executable, "-m", "codexis.worker", str(folder)],
                cwd=package_parent,  # never the downloaded folder
                stdout=output, stderr=subprocess.DEVNULL, timeout=ANALYSIS_SECONDS, check=False,
            )
    except subprocess.TimeoutExpired as error:
        raise ImportFailed(504, "Analysis took too long.") from error
    if result.returncode == TOO_MANY_IMPORTS:
        raise ImportFailed(413, "Repository has too many imports to analyze.")
    if result.returncode != 0:
        raise ImportFailed(422, "This repository could not be analyzed.")
    if output_path.stat().st_size > MAX_RESULT_BYTES:
        raise ImportFailed(413, "The analysis result is larger than 10 MB.")
    return json.loads(output_path.read_bytes())


def analyze_repository(url: str, client: httpx.Client | None = None) -> dict:
    owner, repo = parse_url(url)
    own_client = client is None
    client = client or httpx.Client(timeout=15)
    try:
        # The temporary folder is deleted on success and on every error.
        with tempfile.TemporaryDirectory(prefix="codexis-") as temporary:
            workspace = Path(temporary).resolve()
            archive = workspace / "download.tar.gz"
            download(owner, repo, archive, client)
            folder = workspace / "source" / repo
            folder.parent.mkdir()
            skipped = extract(archive, folder)
            result = run_analysis(folder)
    finally:
        if own_client:
            client.close()
    return {"repository": f"{owner}/{repo}", "skipped": skipped, **result}
