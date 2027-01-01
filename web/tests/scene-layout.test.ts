import { expect, it } from "vitest";
import { fitDistance, visibleLabels } from "../lib/scene-layout";
import { PerspectiveCamera, Vector3 } from "three";

it("fits projected plane corners within 80 percent of the viewport", () => {
  const corners: [number, number, number][] = [
    [-12, 0, -8], [-12, 0, 8], [12, 0, -8], [12, 0, 8],
    [-12, -7, -8], [-12, -7, 8], [12, -7, -8], [12, -7, 8],
  ];
  const centre: [number, number, number] = [0, -3.5, 0];
  const direction: [number, number, number] = [1, 0.85, 1.35];
  const distance = fitDistance(corners, centre, direction, 45, 1.6);
  const camera = new PerspectiveCamera(45, 1.6, 0.01, 1000);
  camera.position.copy(new Vector3(...centre).add(new Vector3(...direction).normalize().multiplyScalar(distance)));
  camera.lookAt(...centre);
  camera.updateMatrixWorld();
  for (const corner of corners) {
    const projected = new Vector3(...corner).project(camera);
    expect(Math.max(Math.abs(projected.x), Math.abs(projected.y))).toBeLessThanOrEqual(0.80001);
  }
});

it("keeps higher-priority labels when their screen rectangles collide", () => {
  const labels = [
    { id: "other", x: 50, y: 50, width: 40, height: 20, priority: 0 },
    { id: "selected", x: 50, y: 50, width: 40, height: 20, priority: 3 },
    { id: "far", x: 120, y: 50, width: 40, height: 20, priority: 0 },
  ];
  expect([...visibleLabels(labels, 160, 100)].sort()).toEqual(["far", "selected"]);
});
