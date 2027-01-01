"use client";

import cytoscape, { type Core } from "cytoscape";
import { useEffect, useRef, type KeyboardEvent } from "react";
import type { Graph } from "../lib/graph";
import { fileId, graphElements } from "../lib/graph-elements";
import { fitGraph, graphKeyAction } from "../lib/graph-viewport";
import { affectedFiles } from "../lib/graph-overview";

type Props = {
  graph: Graph;
  selected: string;
  highlighted: string[] | null;
  onSelect: (file: string) => void;
};

export function GraphView({ graph, selected, highlighted, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Core | null>(null);

  useEffect(() => {
    if (!container.current || !graph.files.length) return;
    const theme = getComputedStyle(container.current);
    const colour = (token: string) => theme.getPropertyValue(token).trim();
    const cy = cytoscape({
      container: container.current,
      elements: graphElements(graph),
      layout: {
        name: "breadthfirst", directed: true, animate: false, padding: 32,
        nodeDimensionsIncludeLabels: true, avoidOverlap: true, spacingFactor: 1.3,
        ...(graph.files.length <= 40 ? {
          fit: false,
          boundingBox: { x1: 0, y1: 0, w: 400, h: 300 },
        } : {}),
      },
      minZoom: 0.15,
      maxZoom: 4,
      style: [
        {
          selector: "node",
          style: {
            "background-color": "data(colour)", "border-color": colour("--border-strong"), "border-width": 1,
            "shape": "ellipse", "width": 20, "height": 20,
            "label": "", "color": colour("--text"), "font-size": 12,
            "font-family": "system-ui", "text-valign": "top", "text-margin-y": -5,
          },
        },
        {
          selector: "edge",
          style: {
            "width": 1.8, "line-color": colour("--edge"), "target-arrow-color": colour("--edge"),
            "target-arrow-shape": "triangle", "curve-style": "bezier",
            "arrow-scale": 0.8,
          },
        },
        {
          selector: "edge.related",
          style: {
            "line-color": colour("--accent"), "target-arrow-color": colour("--accent"),
            "label": "data(lineLabel)", "font-size": 9, "color": colour("--muted"),
            "text-background-color": colour("--background"), "text-background-opacity": 1,
          },
        },
        { selector: "edge.type-only", style: { "line-style": "dashed" } },
        { selector: ".dimmed", style: { "opacity": 0.2 } },
        { selector: "node.cycle-file", style: { "border-color": "#ff6259", "border-width": 2 } },
        { selector: "edge.cycle-link", style: { "line-color": "#ff6259", "target-arrow-color": "#ff6259" } },
        { selector: "node.affected", style: { "background-color": "#ffd08a" } },
        { selector: "node.hovered, node.selected-file, node.highlighted", style: { "label": "data(label)" } },
        { selector: "node.highlighted", style: { "border-color": colour("--accent"), "border-width": 2 } },
        { selector: "node.selected-file", style: {
          "background-color": colour("--accent"), "border-color": colour("--accent"), "color": colour("--background"),
        } },
      ],
    });
    cy.on("tap", "node", (event) => onSelect(event.target.data("path") as string));
    cy.on("mouseover", "node", (event) => event.target.addClass("hovered"));
    cy.on("mouseout", "node", (event) => event.target.removeClass("hovered"));
    const observer = new ResizeObserver(() => {
      if (!container.current?.clientWidth || !container.current.clientHeight) return;
      cy.resize();
      fitGraph(cy);
    });
    observer.observe(container.current);
    instance.current = cy;
    return () => { observer.disconnect(); instance.current = null; cy.destroy(); };
  }, [graph, onSelect]);

  useEffect(() => {
    const cy = instance.current;
    if (!cy) return;
    cy.nodes().removeClass("selected-file affected");
    cy.edges().removeClass("related");
    if (selected) {
      for (const file of affectedFiles(graph, selected)) cy.getElementById(fileId(file)).addClass("affected");
      const node = cy.getElementById(fileId(selected));
      node.addClass("selected-file");
      node.connectedEdges().addClass("related");
    }
  }, [graph, selected]);

  useEffect(() => {
    const cy = instance.current;
    if (!cy) return;
    cy.elements().removeClass("dimmed highlighted");
    if (highlighted === null) return;
    const ids = new Set(highlighted.map(fileId));
    cy.nodes().forEach((node) => { node.addClass(ids.has(node.id()) ? "highlighted" : "dimmed"); });
    cy.edges().forEach((edge) => {
      if (!ids.has(edge.source().id()) || !ids.has(edge.target().id())) edge.addClass("dimmed");
    });
  }, [graph, highlighted]);

  function zoom(factor: number) {
    const cy = instance.current;
    if (cy) cy.zoom(Math.max(cy.minZoom(), Math.min(cy.maxZoom(), cy.zoom() * factor)));
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const action = graphKeyAction(event.key);
    const cy = instance.current;
    if (!action || !cy) return;
    event.preventDefault();
    if (action === "zoom-in") zoom(1.25);
    else if (action === "zoom-out") zoom(0.8);
    else if (action === "fit") fitGraph(cy);
    else if (action === "clear") onSelect("");
    else {
      const offsets: Record<string, { x: number; y: number }> = {
        left: { x: 40, y: 0 }, right: { x: -40, y: 0 },
        up: { x: 0, y: 40 }, down: { x: 0, y: -40 },
      };
      cy.panBy(offsets[action]);
    }
  }

  if (!graph.files.length) return <p>No source files found.</p>;

  return (
    <section className="graph-view" aria-label="Dependency graph">
      <div className="graph-header">
        <span className="graph-hint">Drag to pan / Scroll to zoom</span>
        <div className="graph-controls">
          <button onClick={() => zoom(1.25)} aria-label="Zoom in">+</button>
          <button onClick={() => zoom(0.8)} aria-label="Zoom out">&#8722;</button>
          <button onClick={() => { const cy = instance.current; if (cy) fitGraph(cy); }}>Fit</button>
        </div>
      </div>
      <div ref={container} className="graph-canvas" role="region" tabIndex={0} onKeyDown={handleKey}
        aria-label="Dependency graph. Arrow keys pan, plus and minus zoom, zero fits, Escape clears selection." />
    </section>
  );
}
