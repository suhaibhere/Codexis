import { useState } from "react";
import type { Dependency, Graph } from "../lib/graph";
import { affectedFiles, graphOverview } from "../lib/graph-overview";

type Props = {
  graph: Graph | null;
  selected: string;
  onSelect: (file: string) => void;
  repository?: string;
};

function LinkList({ links, outgoing, onSelect }: {
  links: Dependency[];
  outgoing: boolean;
  onSelect: (file: string) => void;
}) {
  if (!links.length) return <p className="quiet">None found.</p>;
  return (
    <ul className="evidence-list">
      {links.map((link) => {
        const file = outgoing ? link.target : link.source;
        const lines = [link.line, ...link.additional_lines];
        const texts = [link.import_text, ...link.additional_import_texts];
        return (
          <li key={link.source + ":" + link.target}>
            <button className="detail-link" onClick={() => onSelect(file)}>{file}</button>
            {link.type_checking && <span className="evidence-tag">Type only</span>}
            {link.inferred && <span className="evidence-tag">Inferred</span>}
            {lines.map((line, index) => (
              <div className="evidence-line" key={line + ":" + index}>
                <span>{link.source}:{line}</span>
                {texts[index] && <code>{texts[index]}</code>}
              </div>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

export function FileDetails({ graph, selected, onSelect, repository = "Repository" }: Props) {
  const links = graph?.dependencies ?? [];
  const affected = graph && selected ? affectedFiles(graph, selected) : new Set<string>();
  const lines = graph && selected ? graph.file_lines?.[selected] : graph ? graphOverview(graph).totalLines : null;
  const [copied, setCopied] = useState(false);
  async function copySummary() {
    if (!graph) return;
    const summary = selected
      ? selected + ": " + (lines ?? "unknown") + " lines, affects " + affected.size + " files"
      : repository + ": " + graph.files.length + " files, " + graph.cycle_count + " import cycles";
    try { await navigator.clipboard.writeText(summary); setCopied(true); }
    catch { setCopied(false); }
  }
  return (
    <>
      <h2 className="visually-hidden">File details</h2>
      {graph && <>
        <h3 className="inspector-title">{selected ? selected.split("/").pop() : repository}</h3>
        <p className="inspector-path">{selected || "Repository overview"}</p>
        <dl className="inspector-stats">
          <div><dt>Lines</dt><dd>{lines?.toLocaleString() ?? "—"}</dd></div>
          <div><dt>{selected ? "Files affected" : "Files"}</dt><dd>{selected ? affected.size : graph.files.length}</dd></div>
          {!selected && <><div><dt>Links</dt><dd>{links.length}</dd></div>
            <div><dt>Import cycles</dt><dd>{graph.cycle_count}</dd></div></>}
        </dl>
        {selected && <p>{affected.size
          ? "A change may affect " + affected.size + " other files through runtime imports."
          : "No other files import this file through runtime links."}</p>}
      </>}
      {selected && (
        <>
          <section className="detail-section">
            <h3>Imports</h3>
            <LinkList links={links.filter((link) => link.source === selected)} outgoing onSelect={onSelect} />
          </section>
          <section className="detail-section">
            <h3>Imported by</h3>
            <LinkList links={links.filter((link) => link.target === selected)} outgoing={false} onSelect={onSelect} />
          </section>
        </>
      )}
      {graph && <button className="copy-summary" onClick={() => { setCopied(false); void copySummary(); }}>
        {copied ? "Copied" : "Copy summary"}
      </button>}
    </>
  );
}
