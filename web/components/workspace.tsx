"use client";

import { useEffect, useState } from "react";
import { loadSampleGraph } from "../lib/api";
import type { Graph } from "../lib/graph";
import { WorkspaceLayout } from "./workspace-layout";

export function Workspace() {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");

  useEffect(() => {
    let active = true;
    loadSampleGraph().then(
      (data) => { if (active) setGraph(data); },
      () => { if (active) setError("Could not load the local API graph."); },
    );
    return () => { active = false; };
  }, []);

  return (
    <WorkspaceLayout
      toolbar={<strong className="brand">Codexis</strong>}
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
          {graph?.cycles.map((cycle, i) => <p key={i}>{cycle.join(" → ")}</p>)}
          <h2>Unresolved imports</h2>
          {graph?.unresolved.length === 0 && <p>None</p>}
          {graph?.unresolved.map((entry, i) => <p key={i}>{entry.source}:{entry.line} · {entry.name}</p>)}
        </>
      }
      details={<><h2>File details</h2><p>{selected || "Select a file."}</p></>}
    >
      {error ? <p role="alert">{error}</p> : !graph ? <p role="status">Loading graph…</p> : (
        <>
          <h1>Dependency graph</h1>
          <ul className="plain-list">
            {graph.dependencies.map((link) => (
              <li key={link.source + ":" + link.target}>
                {link.source}:{link.line} → {link.target}
              </li>
            ))}
          </ul>
        </>
      )}
    </WorkspaceLayout>
  );
}
