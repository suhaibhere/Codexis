import type { Dependency, Graph } from "./graph";

export function foldersToReveal(files: string[]): Set<string> {
  const folders = new Set<string>();
  for (const file of files) {
    const parts = file.split("/");
    for (let i = 1; i < parts.length; i++) folders.add(parts.slice(0, i).join("/"));
  }
  return folders;
}

type GroupNode = { id: string; kind: "file" | "folder"; path: string; members: string[] };
const key = (kind: GroupNode["kind"], path: string) => JSON.stringify([kind, path]);
const edgeKey = (source: string, target: string) => JSON.stringify([source, target]);

export function groupScene(graph: Graph, expanded: Set<string>) {
  const nodes = new Map<string, GroupNode>();
  const fileToNode = new Map<string, string>();
  const groupFolders = graph.files.length > 100;
  for (const file of graph.files) {
    const parts = file.split("/");
    let folder = "";
    if (groupFolders) {
      for (let i = 1; i < parts.length; i++) {
        const path = parts.slice(0, i).join("/");
        if (!expanded.has(path)) { folder = path; break; }
      }
    }
    const kind = folder ? "folder" : "file";
    const path = folder || file;
    const id = key(kind, path);
    if (!nodes.has(id)) nodes.set(id, { id, kind, path, members: [] });
    nodes.get(id)!.members.push(file);
    fileToNode.set(file, id);
  }

  const combined = new Map<string, Dependency>();
  const linkCounts = new Map<string, number>();
  for (const link of graph.dependencies) {
    const source = fileToNode.get(link.source);
    const target = fileToNode.get(link.target);
    if (!source || !target || source === target) continue;
    const id = edgeKey(source, target);
    linkCounts.set(id, (linkCounts.get(id) ?? 0) + 1);
    const lines = [link.line, ...link.additional_lines];
    const existing = combined.get(id);
    if (existing) {
      existing.type_checking &&= link.type_checking;
      const all = [...new Set([existing.line, ...existing.additional_lines, ...lines])].sort((a, b) => a - b);
      existing.line = all[0];
      existing.additional_lines = all.slice(1);
    } else {
      combined.set(id, {
        ...link, source, target, line: lines[0], additional_lines: lines.slice(1),
        import_text: "", additional_import_texts: [],
      });
    }
  }
  const cycles = graph.cycles.map((cycle) => {
    const mapped: string[] = [];
    for (const file of cycle) {
      const id = fileToNode.get(file);
      if (id && mapped[mapped.length - 1] !== id) mapped.push(id);
    }
    return mapped;
  }).filter((cycle) => cycle.length > 0);
  const projected: Graph = {
    files: [...nodes.keys()], dependencies: [...combined.values()], cycles,
    cycle_count: cycles.length, external: [], unresolved: [], ambiguous: [], errors: [],
  };
  return { nodes: [...nodes.values()], graph: projected, fileToNode, linkCounts };
}
