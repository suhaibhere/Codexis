import { expect, it } from "vitest";
import { groupScene, foldersToReveal } from "../lib/scene-groups";
import type { Graph } from "../lib/graph";

function graph(files: string[], pairs: [string, string][]): Graph {
  return {
    files, dependencies: pairs.map(([source, target], i) => ({
      source, target, line: i + 1, import_text: "", additional_lines: [],
      additional_import_texts: [], inferred: false, type_checking: false,
    })),
    cycles: [], cycle_count: 0, external: [], unresolved: [], ambiguous: [], errors: [],
  };
}

const files = ["src/a.ts", "src/nested/b.ts", "lib/c.ts", ...Array.from({ length: 98 }, (_, i) => "other/" + i + ".ts")];

it("collapses folders and combines links between them above 100 files", () => {
  const result = groupScene(graph(files, [["src/a.ts", "lib/c.ts"], ["src/nested/b.ts", "lib/c.ts"]]), new Set());
  expect(result.nodes.every((node) => node.kind === "folder")).toBe(true);
  expect(result.graph.dependencies).toHaveLength(1);
  expect(result.linkCounts.get(JSON.stringify(['["folder","src"]', '["folder","lib"]']))).toBe(2);
});

it("expands folders and reveals ancestors for selected or searched files", () => {
  expect([...foldersToReveal(["src/nested/b.ts", "root.ts"])].sort()).toEqual(["src", "src/nested"]);
  const result = groupScene(graph(files, []), new Set(["src", "src/nested"]));
  expect(result.nodes.some((node) => node.kind === "file" && node.path === "src/nested/b.ts")).toBe(true);
  expect(result.nodes.some((node) => node.kind === "folder" && node.path === "lib")).toBe(true);
});

it("keeps small graphs at file level", () => {
  const result = groupScene(graph(["src/a.ts", "src/b.ts"], [["src/a.ts", "src/b.ts"]]), new Set());
  expect(result.nodes.map((node) => node.kind)).toEqual(["file", "file"]);
  expect(result.graph.dependencies).toHaveLength(1);
});
