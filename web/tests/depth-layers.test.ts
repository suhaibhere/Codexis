import { expect, it } from "vitest";
import { depthLayers } from "../lib/depth-layers";

const edge = (source: string, target: string, type_checking = false) => ({ source, target, type_checking });

it("places imports below their importers by the longest runtime path", () => {
  const layers = depthLayers(["a", "b", "c", "d", "alone"], [
    edge("a", "b"), edge("a", "d"), edge("b", "c"), edge("c", "d"), edge("d", "a", true),
  ]);
  expect(Object.fromEntries(layers)).toEqual({ a: 0, b: 1, c: 2, d: 3, alone: 0 });
});

it("keeps cycles together and preserves depth on either side", () => {
  const layers = depthLayers(["root", "a", "b", "end"], [
    edge("root", "a"), edge("a", "b"), edge("b", "a"), edge("b", "end"),
  ]);
  expect(Object.fromEntries(layers)).toEqual({ root: 0, a: 1, b: 1, end: 2 });
});

it("handles empty graphs, isolated files and missing endpoints", () => {
  expect([...depthLayers([], [])]).toEqual([]);
  expect([...depthLayers(["a"], [edge("a", "missing")])]).toEqual([["a", 0]]);
});
