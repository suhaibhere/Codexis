"use client";

import { useEffect, useRef } from "react";

export function GraphSearch({ query, matches, onQuery, onSelect }: {
  query: string; matches: string[]; onQuery: (value: string) => void; onSelect: (file: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey &&
          !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !target.isContentEditable) {
        event.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  function pick(file: string) { onSelect(file); onQuery(""); input.current?.focus(); }
  return (
    <div className="graph-search">
      <label className="visually-hidden" htmlFor="graph-search">Find a file</label>
      <input id="graph-search" ref={input} type="search" autoComplete="off" value={query}
        placeholder="Find a file (press /)" onChange={(event) => onQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onQuery("");
          if (event.key === "Enter" && query.trim() && matches.length) { event.preventDefault(); pick(matches[0]); }
        }} />
      {query.trim() && <div className="search-hits">
        {matches.slice(0, 8).map((file) => <button key={file} onClick={() => pick(file)}>{file}</button>)}
        {!matches.length && <p>No matching files.</p>}
      </div>}
    </div>
  );
}
