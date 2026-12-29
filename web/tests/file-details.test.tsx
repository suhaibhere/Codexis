import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { FileDetails } from "../components/file-details";
import type { Graph } from "../lib/graph";

const graph: Graph = {
  files: ["a.py", "b.py"], dependencies: [{
    source: "a.py", target: "b.py", line: 2, import_text: "import b",
    additional_lines: [5], additional_import_texts: ["from b import x"],
    inferred: false, type_checking: false,
  }],
  external: [], unresolved: [], ambiguous: [], cycles: [], cycle_count: 0, errors: [],
};

it("shows outgoing and incoming links with every source line as text", () => {
  const outgoing = renderToStaticMarkup(<FileDetails graph={graph} selected="a.py" onSelect={() => {}} />);
  const incoming = renderToStaticMarkup(<FileDetails graph={graph} selected="b.py" onSelect={() => {}} />);
  expect(outgoing).toContain("Imports");
  expect(incoming).toContain("Imported by");
  for (const html of [outgoing, incoming]) {
    expect(html).toContain("import b");
    expect(html).toContain("from b import x");
    expect(html).toContain("a.py:5");
  }
});
