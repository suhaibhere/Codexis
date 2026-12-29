"use client";

import cytoscape, { type Core } from "cytoscape";
import { useEffect, useRef } from "react";
import type { Graph } from "../lib/graph";
import { fileId, graphElements } from "../lib/graph-elements";

type Props = {
  graph: Graph;
  selected: string;
  onSelect: (file: string) => void;
};

export function GraphView({ graph, selected, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Core | null>(null);

  useEffect(() => {
    if (!container.current || !graph.files.length) return;
    const theme = getComputedStyle(container.current);
    const colour = (token: string) => theme.getPropertyValue(token).trim();
    const cy = cytoscape({
      container: container.current,
      elements: graphElements(graph),
      layout: { name: "cose", animate: false, padding: 32 },
      minZoom: 0.15,
      maxZoom: 4,
      style: [
        {
          selector: "node",
          style: {
            "background-color": colour("--surface"), "border-color": colour("--accent"), "border-width": 1,
            "shape": "round-rectangle", "width": 18, "height": 18,
            "label": "data(label)", "color": colour("--text"), "font-size": 11,
            "text-valign": "bottom", "text-margin-y": 5,
          },
        },
        {
          selector: "edge",
          style: {
            "width": 1.5, "line-color": colour("--muted"), "target-arrow-color": colour("--muted"),
            "target-arrow-shape": "triangle", "curve-style": "bezier",
            "label": "data(lineLabel)", "font-size": 9, "color": colour("--muted"),
            "text-background-color": colour("--background"), "text-background-opacity": 1,
          },
        },
        { selector: "edge.type-only", style: { "line-style": "dashed" } },
        { selector: "node.selected-file", style: { "background-color": colour("--accent") } },
      ],
    });
    cy.on("tap", "node", (event) => onSelect(event.target.data("path") as string));
    instance.current = cy;
    return () => { instance.current = null; cy.destroy(); };
  }, [graph, onSelect]);

  useEffect(() => {
    const cy = instance.current;
    if (!cy) return;
    cy.nodes().removeClass("selected-file");
    if (selected) cy.getElementById(fileId(selected)).addClass("selected-file");
  }, [graph, selected]);

  function zoom(factor: number) {
    const cy = instance.current;
    if (cy) cy.zoom(Math.max(cy.minZoom(), Math.min(cy.maxZoom(), cy.zoom() * factor)));
  }

  if (!graph.files.length) return <p>No source files found.</p>;

  return (
    <section className="graph-view" aria-label="Dependency graph">
      <div className="graph-controls">
        <button onClick={() => zoom(1.25)} aria-label="Zoom in">+</button>
        <button onClick={() => zoom(0.8)} aria-label="Zoom out">âˆ’</button>
        <button onClick={() => { const cy = instance.current; if (cy) cy.fit(cy.elements(), 32); }}>Fit</button>
      </div>
      <div ref={container} className="graph-canvas" role="img" aria-label="Interactive directed dependency graph" />
    </section>
  );
}
