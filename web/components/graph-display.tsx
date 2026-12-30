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
  highlighted: string[] | null;
  onSelect: (file: string) => void;
};

export function GraphDisplay(props: Props) {
  const [view, setView] = useState<ViewMode>("2d");
  return (
    <>
      <div className="view-toolbar"><ViewToggle view={view} onChange={setView} /></div>
      {view === "2d" ? <GraphView {...props} /> : <SceneView graph={props.graph} />}
    </>
  );
}
