import { depthLayers } from "./depth-layers";

type Link = { source: string; target: string; type_checking: boolean };
export type Position = [number, number, number];

export function sceneData(files: string[], links: Link[], cycles: string[][]) {
  const layers = depthLayers(files, links);
  const incoming = new Map(files.map((file) => [file, new Set<string>()]));
  const linked = new Set<string>();
  const cycleEdges = new Set<string>();
  const cycleFiles = new Set<string>();
  const pair = (source: string, target: string) => JSON.stringify([source, target]);
  for (const cycle of cycles) {
    for (let i = 0; i < cycle.length; i++) {
      cycleFiles.add(cycle[i]);
      if (i + 1 < cycle.length) cycleEdges.add(pair(cycle[i], cycle[i + 1]));
    }
    if (cycle.length > 1) cycleEdges.add(pair(cycle[cycle.length - 1], cycle[0]));
  }
  const validLinks = links.filter((link) => layers.has(link.source) && layers.has(link.target));
  for (const link of validLinks) {
    incoming.get(link.target)!.add(link.source);
    linked.add(link.source);
    linked.add(link.target);
  }

  const groups = new Map<number, string[]>();
  for (const [file, layer] of layers) {
    if (!groups.has(layer)) groups.set(layer, []);
    groups.get(layer)!.push(file);
  }
  const nodes: { file: string; layer: number; position: Position; radius: number; isolated: boolean; cycle: boolean }[] = [];
  const planes: { layer: number; y: number; width: number; depth: number }[] = [];
  for (const [layer, group] of [...groups].sort(([a], [b]) => a - b)) {
    group.sort();
    const columns = Math.ceil(Math.sqrt(group.length));
    const rows = Math.ceil(group.length / columns);
    const y = -layer * 3.5;
    planes.push({ layer, y, width: columns * 6 + 4, depth: rows * 6 + 4 });
    group.forEach((file, index) => {
      const x = (index % columns - (columns - 1) / 2) * 6;
      const z = (Math.floor(index / columns) - (rows - 1) / 2) * 6;
      nodes.push({
        file, layer, position: [x, y, z],
        radius: 0.32 + Math.min(0.4, 0.09 * Math.sqrt(incoming.get(file)!.size)),
        isolated: !linked.has(file), cycle: cycleFiles.has(file),
      });
    });
  }
  const edges = validLinks.map((link) => ({
    source: link.source, target: link.target, typeOnly: link.type_checking,
    cycle: !link.type_checking && cycleEdges.has(pair(link.source, link.target)),
  }));
  return { nodes, edges, planes };
}
