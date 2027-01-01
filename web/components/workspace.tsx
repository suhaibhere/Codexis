"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { analyzeRepository, loadSampleGraph } from "../lib/api";
import type { Graph } from "../lib/graph";
import { RepositoryForm } from "./repository-form";
import { GraphDisplay } from "./graph-display";
import { WorkspaceLayout } from "./workspace-layout";
import { FileDetails } from "./file-details";
import { matchingFiles } from "../lib/file-search";
import { groupFiles } from "../lib/file-groups";
import { FileGroups } from "./file-groups";

export function Workspace() {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState("");
  const [selectionVersion, setSelectionVersion] = useState(0);
  const selectFile = useCallback((file: string) => {
    setSelected(file);
    setSelectionVersion((version) => version + 1);
  }, []);
  const [url, setUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<string[] | null>(null);
  const userStarted = useRef(false);
  const matches = useMemo(() => matchingFiles(graph?.files ?? [], query), [graph, query]);
  const groups = useMemo(() => groupFiles(matches), [matches]);
  const highlighted = query.trim() ? matches : focus;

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
      setQuery("");
      setFocus(null);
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
          <div className="brand">
            <strong>Codexis</strong>
            <span>Dependency explorer</span>
          </div>
          <RepositoryForm value={url} onChange={setUrl} onSubmit={analyze} loading={analyzing} error={analysisError} />
        </>
      }
      sidebar={
        <>
          <section className="sidebar-section">
            <div className="section-heading"><h2>Files</h2><span>{graph?.files.length ?? 0}</span></div>
            <label className="search-label" htmlFor="file-search">Search files</label>
            <input id="file-search" className="file-search" type="search" value={query}
              onChange={(event) => { setQuery(event.target.value); setFocus(null); }}
              placeholder="Filter by path..." />
            {focus && <button className="detail-link" onClick={() => setFocus(null)}>Clear highlight</button>}
            {graph && !matches.length && <p className="quiet">No matching files.</p>}
            <FileGroups group={groups} selected={selected}
              expanded={Boolean(query.trim()) || (graph?.files.length ?? 0) <= 100} onSelect={selectFile} />
          </section>
          <section className="sidebar-section">
            <div className="section-heading"><h2>Cycles</h2><span>{graph?.cycles.length ?? 0}</span></div>
            {graph?.cycles.length === 0 && <p className="quiet">No cycles found.</p>}
            {graph?.cycles.map((cycle, i) => (
              <button className="detail-link" key={i} onClick={() => { setQuery(""); setFocus(cycle); }}>
                {cycle.join(" \u2192 ")}
              </button>
            ))}
          </section>
          <section className="sidebar-section">
            <div className="section-heading"><h2>Unresolved imports</h2><span>{graph?.unresolved.length ?? 0}</span></div>
            {graph?.unresolved.length === 0 && <p className="quiet">No unresolved imports.</p>}
            {graph?.unresolved.map((entry, i) => (
              <button className="detail-link" key={i} onClick={() => {
                setQuery(""); setFocus([entry.source]); selectFile(entry.source);
              }}>{entry.source}:{entry.line} / {entry.name}</button>
            ))}
          </section>
        </>
      }
      details={<FileDetails graph={graph} selected={selected} onSelect={selectFile} />}
    >
      {(!graph || analyzing || loadError) && <div className="canvas-heading"><h1>Dependency graph</h1></div>}
      {analyzing ? <p role="status">Analyzing repository...</p> : loadError ? <p role="alert">{loadError}</p> : !graph ? <p role="status">Loading graph...</p> : (
        <GraphDisplay graph={graph} selected={selected} selectionVersion={selectionVersion}
          highlighted={highlighted} onSelect={selectFile} />
      )}
    </WorkspaceLayout>
  );
}
