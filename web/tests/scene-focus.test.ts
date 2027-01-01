import { expect, it } from "vitest";
import { sceneFocus, sceneEdgeKey } from "../lib/scene-focus";
import type { Graph } from "../lib/graph";

const graph: Graph = {
  files: ["a", "b", "c"],
  dependencies: [{
    source: "a", target: "b", line: 2, import_text: "import b",
    additional_lines: [5], additional_import_texts: ["from b import x"],
    inferred: false, type_checking: false,
  }],
  external: [], unresolved: [], ambiguous: [], cycles: [], cycle_count: 0, errors: [],
};

it("highlights selected links with all line numbers and keeps their endpoints visible", () => {
  const focus = sceneFocus(graph, "a", ["c"]);
  expect(focus.edges.get(sceneEdgeKey("a", "b"))).toEqual({
    related: true, dimmed: false, lineLabel: "2, 5",
  });
  expect(focus.nodes.get("b")?.dimmed).toBe(false);
  expect(focus.nodes.get("c")?.highlighted).toBe(true);
});

it("dims unmatched nodes and links for sidebar searches", () => {
  const focus = sceneFocus(graph, "", ["c"]);
  expect(focus.nodes.get("a")?.dimmed).toBe(true);
  expect(focus.edges.get(sceneEdgeKey("a", "b"))?.dimmed).toBe(true);
});
