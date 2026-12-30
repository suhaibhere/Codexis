"""Local HTTP API. Run: python -m uvicorn codexis.api:app --reload"""

import os
from pathlib import Path
from threading import Lock

from fastapi import FastAPI, HTTPException
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field

from .github import ImportFailed, analyze_repository
from .graph import build_graph
from .serialize import graph_to_dict

SAMPLES = Path(__file__).resolve().parent.parent / "samples"
SAMPLE_NAMES = ("cycle", "scripts")

app = FastAPI(title="Codexis")
# Refuse requests addressed to other host names (protects against DNS rebinding).
allowed_hosts = os.environ.get("CODEXIS_ALLOWED_HOSTS") or "localhost,127.0.0.1"
app.add_middleware(TrustedHostMiddleware,
                   allowed_hosts=[host.strip() for host in allowed_hosts.split(",")])
analysis_lock = Lock()


class AnalyzeRequest(BaseModel):
    url: str = Field(max_length=200)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/samples/{name}/graph")
def sample_graph(name: str) -> dict:
    # Only fixed names are accepted, never a path from the request.
    if name not in SAMPLE_NAMES:
        raise HTTPException(404, "Unknown sample")
    root = SAMPLES / name
    return graph_to_dict(root, build_graph(root))


@app.post("/analyze")
def analyze(request: AnalyzeRequest) -> dict:
    if not analysis_lock.acquire(blocking=False):
        raise HTTPException(429, "Another analysis is running. Try again shortly.")
    try:
        return analyze_repository(request.url)
    except ImportFailed as error:
        raise HTTPException(error.status, error.message) from error
    finally:
        analysis_lock.release()
