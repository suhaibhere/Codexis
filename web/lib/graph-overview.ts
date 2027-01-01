import type { Graph } from "./graph";

const palette = ["#ff7aa2", "#5aa9ff", "#5fd39a", "#ffb454", "#b99cff", "#4fd6d2"];

export function fileColours(files: string[]) {
  const names = [...new Set(files.map((file) => file.includes("/") ? file.split("/")[0] : "(root)"))].sort();
  const colours = new Map(names.map((name, index) => [name, palette[index % palette.length]]));
  return new Map(files.map((file) => [file, colours.get(file.includes("/") ? file.split("/")[0] : "(root)")!]));
}

export function graphOverview(graph: Graph) {
  const groups = new Map<string, { name: string; files: string[]; lines: number | null; share: number | null }>();
  const counts = graph.file_lines;
  const complete = !!counts && graph.files.every((file) => typeof counts[file] === "number");
  for (const file of graph.files) {
    const name = file.includes("/") ? file.split("/")[0] : "(root)";
    if (!groups.has(name)) groups.set(name, { name, files: [], lines: complete ? 0 : null, share: null });
    const group = groups.get(name)!;
    group.files.push(file);
    if (complete) group.lines = (group.lines ?? 0) + counts![file];
  }
  const totalLines = complete ? [...groups.values()].reduce((sum, group) => sum + (group.lines ?? 0), 0) : null;
  for (const group of groups.values()) {
    group.share = totalLines ? (group.lines ?? 0) / totalLines : null;
  }
  return { groups: [...groups.values()].sort((a, b) => a.name.localeCompare(b.name)), totalLines };
}

export function affectedFiles(graph: Graph, selected: string): Set<string> {
  const incoming = new Map<string, string[]>();
  for (const link of graph.dependencies) {
    if (link.type_checking) continue;
    if (!incoming.has(link.target)) incoming.set(link.target, []);
    incoming.get(link.target)!.push(link.source);
  }
  const seen = new Set([selected]);
  const pending = [selected];
  while (pending.length) {
    for (const file of incoming.get(pending.pop()!) ?? []) {
      if (!seen.has(file)) { seen.add(file); pending.push(file); }
    }
  }
  seen.delete(selected);
  return seen;
}
