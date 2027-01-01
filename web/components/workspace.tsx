"use client";

import { useCallback, useMemo, useState, type FormEvent } from "react";
import { analyzeRepository } from "../lib/api";
import type { Graph } from "../lib/graph";
import { RepositoryForm } from "./repository-form";
import { GraphDisplay } from "./graph-display";
import { WorkspaceLayout } from "./workspace-layout";
import { FileDetails } from "./file-details";
import { matchingFiles } from "../lib/file-search";
import { groupFiles } from "../lib/file-groups";
import { FileGroups } from "./file-groups";
import { GraphSearch } from "./graph-search";
import { fileColours, graphOverview } from "../lib/graph-overview";

export function Workspace() {
  const [graph, setGraph] = useState<Graph | null>(null);
  const [selected, setSelected] = useState("");
  const [selectionVersion, setSelectionVersion] = useState(0);
  const selectFile = useCallback((file: string) => {
    setSelected(file);
    setSelectionVersion((version) => version + 1);
  }, []);
  const [url, setUrl] = useState("");
  const [repository, setRepository] = useState("");
  const [activeGroup, setActiveGroup] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState<string[] | null>(null);
  const matches = useMemo(() => matchingFiles(graph?.files ?? [], query), [graph, query]);
  const groups = useMemo(() => groupFiles(matches), [matches]);
  const highlighted = query.trim() ? matches : focus;
  const overview = useMemo(() => graph ? graphOverview(graph) : null, [graph]);
  const colours = useMemo(() => fileColours(graph?.files ?? []), [graph]);

  async function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!url.trim() || analyzing) return;
    setAnalyzing(true);
    setAnalysisError("");
    try {
      const data = await analyzeRepository(url.trim());
      setGraph(data);
      setRepository(url.trim().replace(/^https:\/\/github\.com\//i, "").replace(/\.git\/?$/, ""));
      setSelected("");
      setQuery("");
      setFocus(null);
      setActiveGroup("");
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Repository analysis failed.");
    } finally {
      setAnalyzing(false);
    }
  }

  function exportGraph() {
    if (!graph) return;
    const blob = new Blob([JSON.stringify(graph, null, 2)], { type: "application/json" });
    const address = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = address;
    link.download = "codexis-graph.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }

  return (
    <WorkspaceLayout
      toolbar={
        <>
          <div className="brand">
            <strong>Codexis</strong>
          </div>
          <span className="repo-name">{graph ? repository : "No repository loaded"}</span>
          <RepositoryForm value={url} onChange={setUrl} onSubmit={analyze} loading={analyzing} error={analysisError} />
          <GraphSearch query={query} matches={matches}
            onQuery={(value) => { setQuery(value); setFocus(null); setActiveGroup(""); }}
            onSelect={(file) => { selectFile(file); setFocus(null); setActiveGroup(""); }} />
          <button className="export-button" disabled={!graph} onClick={exportGraph}>Export</button>
        </>
      }
      sidebar={
        <>
          <section className="sidebar-section">
            <div className="section-heading"><h2>Share of code</h2></div>
            {overview?.groups.map((group) => <button key={group.name} className="module-button"
              aria-pressed={activeGroup === group.name} onClick={() => {
                const clear = activeGroup === group.name;
                setActiveGroup(clear ? "" : group.name); setFocus(clear ? null : group.files);
                setQuery(""); selectFile("");
              }}>
              <i style={{ background: colours.get(group.files[0]) }} aria-hidden="true" />
              <span>{group.name}</span>
              <small>{group.share === null ? group.files.length + " files" : Math.round(group.share * 100) + "%"}</small>
              {group.share !== null && <b style={{ background: colours.get(group.files[0]), width: group.share * 100 + "%" }} />}
            </button>)}
            {graph && !overview?.groups.length && <p>No source files.</p>}
            {Boolean(graph?.cycle_count) && <button className="cycle-button" aria-pressed={Boolean(focus && !activeGroup)}
              onClick={() => { setQuery(""); setActiveGroup(""); setFocus(graph!.cycles.flat()); selectFile(""); }}>
              {graph!.cycle_count} circular import{graph!.cycle_count === 1 ? "" : "s"}. Show them
            </button>}
          </section>
          <section className="sidebar-section">
            <details className="file-browser">
            <summary>Files ({graph?.files.length ?? 0})</summary>
            {focus && <button className="detail-link" onClick={() => setFocus(null)}>Clear highlight</button>}
            {graph && !matches.length && <p className="quiet">No matching files.</p>}
            <FileGroups group={groups} selected={selected}
              expanded={Boolean(query.trim()) || (graph?.files.length ?? 0) <= 100} onSelect={selectFile} />
            </details>
          </section>
          <section className="sidebar-section">
            <div className="section-heading"><h2>Cycles</h2><span>{graph?.cycles.length ?? 0}</span></div>
            {graph?.cycles.length === 0 && <p className="quiet">No cycles found.</p>}
            {graph?.cycles.map((cycle, i) => (
              <button className="detail-link" key={i} onClick={() => { setQuery(""); setActiveGroup(""); setFocus(cycle); }}>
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
      details={<FileDetails graph={graph} selected={selected} onSelect={selectFile} repository={repository} />}
    >
      {analyzing ? <p className="stage-message" role="status">Analyzing repository...</p> : !graph ? (
        <div className="stage-message"><h1>Codebase Graph</h1><p>Enter a public GitHub repository to explore its imports.</p></div>
      ) : (
        <GraphDisplay graph={graph} selected={selected} selectionVersion={selectionVersion}
          highlighted={highlighted} onSelect={selectFile} />
      )}
    </WorkspaceLayout>
  );
}
