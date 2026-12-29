import type { ElementDefinition } from "cytoscape";
import type { Graph } from "./graph";

export function fileId(path: string): string {
  return "file:" + path;
}

export function graphElements(graph: Graph): ElementDefinition[] {
  const nodes: ElementDefinition[] = graph.files.map((path) => ({
    data: { id: fileId(path), path, label: path },
  }));
  const edges: ElementDefinition[] = graph.dependencies.map((link) => ({
    data: {
      id: "edge:" + encodeURIComponent(link.source) + ":" + encodeURIComponent(link.target),
      source: fileId(link.source),
      target: fileId(link.target),
      line: link.line,
      lineLabel: String(link.line),
      typeChecking: link.type_checking,
      inferred: link.inferred,
    },
    classes: link.type_checking ? "type-only" : "",
  }));
  return [...nodes, ...edges];
}
