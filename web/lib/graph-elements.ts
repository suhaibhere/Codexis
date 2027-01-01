import type { ElementDefinition } from "cytoscape";
import type { Graph } from "./graph";

export function fileId(path: string): string {
  return "file:" + path;
}

export function shortLabels(paths: string[]): Map<string, string> {
  const labels = new Map<string, string>();
  const suffixCounts = new Map<string, number>();
  const suffixes = paths.map((path) => {
    const parts = path.split("/");
    const result: string[] = [];
    for (let depth = 1; depth <= parts.length; depth++) {
      const suffix = parts.slice(-depth).join("/");
      result.push(suffix);
      suffixCounts.set(suffix, (suffixCounts.get(suffix) ?? 0) + 1);
    }
    return result;
  });
  for (let i = 0; i < paths.length; i++) {
    for (const suffix of suffixes[i]) {
      if (suffixCounts.get(suffix) === 1 || suffix === paths[i]) {
        labels.set(paths[i], suffix);
        break;
      }
    }
  }
  return labels;
}

export function graphElements(graph: Graph): ElementDefinition[] {
  const labels = shortLabels(graph.files);
  const nodes: ElementDefinition[] = graph.files.map((path) => ({
    data: { id: fileId(path), path, label: labels.get(path) },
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
