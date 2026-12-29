"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { analyzeRepository, loadSampleGraph } from "../lib/api";
import type { Graph } from "../lib/graph";
import { RepositoryForm } from "./repository-form";
import { GraphView } from "./graph-view";
import { WorkspaceLayout } from "./workspace-layout";

export function Workspace() {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState("");
  const [url, setUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const userStarted = useRef(false);

  useEffect(() => {
    let active = true;
    loadSampleGraph().then(
      (data) => { if (active && !userStarted.current) setGraph(data); },
      () => { if (active && !userStarted.current) setLoadError("Could not load the local API graph."); },
    );
    return () => { active = false; };
  }, []);

  async function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!url.trim() || analyzing) return;
    userStarted.current = true;
    setAnalyzing(true);
    setAnalysisError("");
    setLoadError("");
    try {
      const data = await analyzeRepository(url.trim());
      setGraph(data);
      setSelected("");
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Repository analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <WorkspaceLayout
      toolbar={
        <>
          <strong className="brand">Codexis</strong>
          <RepositoryForm value={url} onChange={setUrl} onSubmit={analyze} loading={analyzing} error={analysisError} />
        </>
      }
      sidebar={
        <>
          <h2>Files</h2>
          <ul className="plain-list">
            {graph?.files.map((file) => (
              <li key={file}>
                <button className="file-button" onClick={() => setSelected(file)}>{file}</button>
              </li>
            ))}
          </ul>
          <h2>Cycles</h2>
          {graph?.cycles.length === 0 && <p>None</p>}
          {graph?.cycles.map((cycle, i) => <p key={i}>{cycle.join(" â†’ ")}</p>)}
          <h2>Unresolved imports</h2>
          {graph?.unresolved.length === 0 && <p>None</p>}
          {graph?.unresolved.map((entry, i) => <p key={i}>{entry.source}:{entry.line} Â· {entry.name}</p>)}
        </>
      }
      details={<><h2>File details</h2><p>{selected || "Select a file."}</p></>}
    >
      {analyzing ? <p role="status">Analyzing repositoryâ€¦</p> : loadError ? <p role="alert">{loadError}</p> : !graph ? <p role="status">Loading graphâ€¦</p> : (
        <>
          <h1>Dependency graph</h1>
          <GraphView graph={graph} selected={selected} onSelect={setSelected} />
        </>
      )}
    </WorkspaceLayout>
  );
}
