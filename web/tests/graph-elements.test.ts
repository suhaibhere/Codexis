import cytoscape from "cytoscape";
import { describe, expect, it } from "vitest";
import { graphElements } from "../lib/graph-elements";
import type { Graph } from "../lib/graph";

const graph: Graph = {
  files: ["a.py", "b.py"],
  dependencies: [{
    source: "a.py", target: "b.py", line: 2, import_text: "import b",
    additional_lines: [], additional_import_texts: [], inferred: false, type_checking: true,
  }],
  external: [], unresolved: [], ambiguous: [], cycles: [], cycle_count: 0, errors: [],
};

describe("graph elements", () => {
  it("preserves CLI files, direction, line evidence and type-only links", () => {
    const cy = cytoscape({ headless: true, elements: graphElements(graph) });
    expect(cy.nodes().map((node) => node.data("path"))).toEqual(graph.files);
    const edge = cy.edges().first();
    expect(edge.source().data("path")).toBe("a.py");
    expect(edge.target().data("path")).toBe("b.py");
    expect(edge.data("line")).toBe(2);
    expect(edge.data("typeChecking")).toBe(true);
    cy.destroy();
  });
});

it("uses short labels and distinguishes files with the same name", () => {
  const elements = graphElements({
    ...graph,
    files: ["src/main.ts", "src/app/index.ts", "tests/index.ts"],
    dependencies: [],
  });
  expect(elements.map((element) => element.data.label)).toEqual([
    "main.ts", "app/index.ts", "tests/index.ts",
  ]);
});
