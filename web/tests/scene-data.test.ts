import { expect, it } from "vitest";
import { sceneData } from "../lib/scene-data";

it("lays out layers, sizes by incoming links and marks cycles and isolated files", () => {
  const links = [
    { source: "a", target: "b", type_checking: false },
    { source: "b", target: "c", type_checking: false },
    { source: "c", target: "b", type_checking: false },
  ];
  const scene = sceneData(["a", "b", "c", "alone"], links, [["b", "c", "b"]]);
  const nodes = new Map(scene.nodes.map((node) => [node.file, node]));
  expect(nodes.get("a")?.layer).toBe(0);
  expect(nodes.get("b")?.layer).toBe(1);
  expect(nodes.get("c")?.layer).toBe(1);
  expect(nodes.get("b")!.radius).toBeGreaterThan(nodes.get("c")!.radius);
  expect(nodes.get("alone")?.isolated).toBe(true);
  expect(scene.edges.filter((edge) => edge.cycle)).toHaveLength(2);
  expect(scene.planes.map((plane) => plane.layer)).toEqual([0, 1]);
});

it("handles an empty scene", () => {
  expect(sceneData([], [], [])).toEqual({ nodes: [], edges: [], planes: [] });
});
