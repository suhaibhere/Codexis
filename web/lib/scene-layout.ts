import { Vector3 } from "three";
import type { Position } from "./scene-data";

export type ScreenLabel = {
  id: string; x: number; y: number; width: number; height: number; priority: number;
};

export function visibleLabels(labels: ScreenLabel[], width: number, height: number): Set<string> {
  const visible = new Set<string>();
  const cells = new Map<string, ScreenLabel[]>();
  for (const label of [...labels].sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))) {
    const left = label.x - label.width / 2;
    const right = label.x + label.width / 2;
    const top = label.y - label.height / 2;
    const bottom = label.y + label.height / 2;
    if (left < 0 || right > width || top < 0 || bottom > height) continue;
    const keys: string[] = [];
    for (let x = Math.floor((left - 2) / 64); x <= Math.floor((right + 2) / 64); x++) {
      for (let y = Math.floor((top - 2) / 64); y <= Math.floor((bottom + 2) / 64); y++) keys.push(x + ":" + y);
    }
    if (keys.some((key) => cells.get(key)?.some((other) =>
      Math.abs(label.x - other.x) < (label.width + other.width) / 2 + 4 &&
      Math.abs(label.y - other.y) < (label.height + other.height) / 2 + 4
    ))) continue;
    for (const key of keys) {
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(label);
    }
    visible.add(label.id);
  }
  return visible;
}

export function fitDistance(corners: Position[], centre: Position, direction: Position, fov: number, aspect: number) {
  const view = new Vector3(...direction).normalize();
  if (!view.lengthSq()) view.set(0, 0, 1);
  const right = new Vector3(0, 1, 0).cross(view).normalize();
  if (!right.lengthSq()) right.set(1, 0, 0);
  const up = view.clone().cross(right).normalize();
  const origin = new Vector3(...centre);
  const tangent = Math.tan(fov * Math.PI / 360) * 0.8;
  let distance = 0.1;
  for (const corner of corners) {
    const point = new Vector3(...corner).sub(origin);
    const depth = point.dot(view);
    distance = Math.max(distance, depth + Math.abs(point.dot(right)) / (tangent * aspect),
      depth + Math.abs(point.dot(up)) / tangent, depth + 0.1);
  }
  return distance;
}

export function planeCorners(planes: { y: number; width: number; depth: number }[]): Position[] {
  return planes.flatMap(({ y, width, depth }) => [
    [-width / 2, y, -depth / 2], [-width / 2, y, depth / 2],
    [width / 2, y, -depth / 2], [width / 2, y, depth / 2],
  ] as Position[]);
}
