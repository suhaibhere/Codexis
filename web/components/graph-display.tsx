"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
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

export function GraphDisplay(props: Props) {
  const [view, setView] = useState<ViewMode>("2d");
  return (
    <>
      <div className="canvas-heading">
        <h1>Dependency graph</h1>
        <span className="graph-count">{props.graph.files.length} files / {props.graph.dependencies.length} links</span>
        <ViewToggle view={view} onChange={setView} />
      </div>
      {view === "2d" ? <GraphView {...props} /> : <SceneView {...props} />}
    </>
  );
}
