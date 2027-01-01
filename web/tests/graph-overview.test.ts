import { expect, it } from "vitest";
import { graphOverview, affectedFiles } from "../lib/graph-overview";
import type { Graph, Dependency } from "../lib/graph";

const link = (source: string, target: string, type_checking = false): Dependency => ({
  source, target, type_checking, line: 1, import_text: "", additional_lines: [],
  additional_import_texts: [], inferred: false,
});
const graph: Graph = {
  files: ["src/a.ts", "src/b.ts", "test/c.ts"],
  file_lines: { "src/a.ts": 3, "src/b.ts": 5, "test/c.ts": 2 },
  dependencies: [link("src/a.ts", "src/b.ts"), link("test/c.ts", "src/a.ts"), link("src/b.ts", "test/c.ts", true)],
  cycles: [], cycle_count: 0, external: [], unresolved: [], ambiguous: [], errors: [],
};

it("groups real files by folder and calculates line shares", () => {
  expect(graphOverview(graph).groups.map(({ name, lines, share }) => [name, lines, share]))
    .toEqual([["src", 8, 0.8], ["test", 2, 0.2]]);
  expect(graphOverview({ ...graph, file_lines: undefined }).groups[0].share).toBeNull();
});

it("finds transitive runtime importers without looping", () => {
  expect([...affectedFiles(graph, "src/b.ts")].sort()).toEqual(["src/a.ts", "test/c.ts"]);
  expect([...affectedFiles(graph, "src/a.ts")]).toEqual(["test/c.ts"]);
});
