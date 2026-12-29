import { describe, expect, it, vi } from "vitest";
import type { Core } from "cytoscape";
import { fitGraph } from "../lib/graph-viewport";

describe("graph fitting", () => {
  it("uses available space up to a readable zoom level", () => {
    const zoom = vi.fn().mockReturnValueOnce(3.8);
    const elements = {};
    const cy = {
      elements: () => elements, fit: vi.fn(), zoom,
      width: () => 800, height: () => 600,
    };
    fitGraph(cy as unknown as Core);
    expect(cy.fit).toHaveBeenCalledWith(elements, 32);
    expect(zoom).toHaveBeenLastCalledWith({
      level: 3, renderedPosition: { x: 400, y: 300 },
    });
  });
});

import { graphKeyAction } from "../lib/graph-viewport";

it("maps graph keyboard controls and ignores unrelated keys", () => {
  expect(graphKeyAction("ArrowLeft")).toBe("left");
  expect(graphKeyAction("+")).toBe("zoom-in");
  expect(graphKeyAction("-")).toBe("zoom-out");
  expect(graphKeyAction("0")).toBe("fit");
  expect(graphKeyAction("Escape")).toBe("clear");
  expect(graphKeyAction("a")).toBeNull();
});
