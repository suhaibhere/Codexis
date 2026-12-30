import type { Graph } from "./graph";

export function sceneEdgeKey(source: string, target: string) {
  return JSON.stringify([source, target]);
}

export function sceneFocus(graph: Graph, selected: string, highlighted: string[] | null) {
  const matches = new Set(highlighted ?? []);
  const relatedFiles = new Set<string>();
  const edges = new Map<string, { related: boolean; dimmed: boolean; lineLabel: string }>();
  for (const link of graph.dependencies) {
    if (selected && (link.source === selected || link.target === selected)) {
      relatedFiles.add(link.source);
      relatedFiles.add(link.target);
    }
  }
  const nodes = new Map(graph.files.map((file) => [file, {
    selected: file === selected,
    highlighted: matches.has(file),
    dimmed: highlighted !== null && !matches.has(file) && !relatedFiles.has(file) && file !== selected,
  }]));
  for (const link of graph.dependencies) {
    const related = Boolean(selected && (link.source === selected || link.target === selected));
    edges.set(sceneEdgeKey(link.source, link.target), {
      related,
      dimmed: highlighted !== null && !related && (!matches.has(link.source) || !matches.has(link.target)),
      lineLabel: [link.line, ...link.additional_lines].join(", "),
    });
  }
  return { nodes, edges };
}
