"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { probeWebGL } from "../lib/scene-access";
import type { Graph } from "../lib/graph";
import { GraphView } from "./graph-view";
import { ViewToggle, type ViewMode } from "./view-toggle";

const SceneView = dynamic(() => import("./scene-view"), {
  ssr: false,
  loading: () => <p role="status">Loading 3D view...</p>,
});

type Props = {
  graph: Graph;
  selected: string;
  selectionVersion: number;
  highlighted: string[] | null;
  onSelect: (file: string) => void;
};

class SceneBoundary extends Component<{ children: ReactNode; onUnavailable: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onUnavailable(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function GraphDisplay(props: Props) {
  const [view, setView] = useState<ViewMode>("2d");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (probeWebGL(() => document.createElement("canvas").getContext("webgl2"))) setView("3d");
  }, []);
  const unavailable = useCallback(() => {
    setView("2d");
    setNotice("3D is unavailable. Showing the 2D graph.");
  }, []);
  function changeView(next: ViewMode) {
    if (next === "3d" && !probeWebGL(() => document.createElement("canvas").getContext("webgl2"))) {
      unavailable();
      return;
    }
    setNotice("");
    setView(next);
  }
  return (
    <div className="graph-stage">
      <div className="canvas-heading">
        <h1 className="visually-hidden">Codebase Graph</h1>
        <span className="graph-count">{props.graph.files.length} files / {props.graph.dependencies.length} links</span>
        <ViewToggle view={view} onChange={changeView} />
      </div>
      {notice && <p role="status">{notice}</p>}
      {view === "2d" ? <GraphView {...props} /> :
        <SceneBoundary onUnavailable={unavailable}><SceneView {...props} onUnavailable={unavailable} /></SceneBoundary>}
    </div>
  );
}
