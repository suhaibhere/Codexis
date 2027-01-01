"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, Sprite, SRGBColorSpace, Vector3 } from "three";
import type { sceneData, Position } from "../lib/scene-data";
import type { sceneFocus } from "../lib/scene-focus";
import { visibleLabels, type ScreenLabel } from "../lib/scene-layout";

type Label = { id: string; text: string; position: Position; priority: number; kind: "file" | "layer" | "line" };

function makeTexture(text: string, kind: Label["kind"]) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d")!;
  const font = kind === "file" ? "12px monospace" : "11px monospace";
  context.font = font;
  const maxWidth = 250;
  let caption = text;
  while (caption.length > 1 && context.measureText(caption).width > maxWidth) caption = caption.slice(0, -1);
  if (caption !== text) caption += "...";
  const width = Math.ceil(context.measureText(caption).width) + 12;
  const height = 22;
  canvas.width = width * 2;
  canvas.height = height * 2;
  context.scale(2, 2);
  context.font = font;
  context.fillStyle = "#20272a";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#46565b";
  context.strokeRect(0.5, 0.5, width - 1, height - 1);
  context.fillStyle = kind === "line" ? "#72c6b5" : kind === "layer" ? "#a0adb2" : "#e5ebed";
  context.textBaseline = "middle";
  context.fillText(caption, 6, height / 2);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { texture, width, height };
}

type Entry = { sprite: Sprite; width: number; height: number; priority: number };

function LabelSprite({ label, entries }: { label: Label; entries: Map<string, Entry> }) {
  const { texture, width, height } = useMemo(() => makeTexture(label.text, label.kind), [label.text, label.kind]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <sprite position={label.position} renderOrder={label.priority + 10}
      ref={(sprite) => {
        if (sprite) entries.set(label.id, { sprite, width, height, priority: label.priority });
        else entries.delete(label.id);
      }}>
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false}
        sizeAttenuation={false} toneMapped={false} />
    </sprite>
  );
}

export function SceneLabels({ scene, focus, names, linkCounts }: {
  scene: ReturnType<typeof sceneData>; focus: ReturnType<typeof sceneFocus>;
  names: Map<string, string>; linkCounts: Map<string, number>;
}) {
  const entries = useRef(new Map<string, Entry>());
  const labels = useMemo(() => {
    const related = new Set<string>();
    for (const edge of scene.edges) {
      const state = focus.edges.get(JSON.stringify([edge.source, edge.target]));
      if (state?.related) { related.add(edge.source); related.add(edge.target); }
    }
    const result: Label[] = scene.nodes.map((node) => {
      const state = focus.nodes.get(node.file)!;
      return {
        id: "file:" + node.file, text: names.get(node.file) ?? node.file,
        position: [node.position[0], node.position[1] + node.radius + 0.4, node.position[2]],
        priority: state.selected ? 5 : related.has(node.file) ? 4 : state.highlighted ? 3 : 1,
        kind: "file",
      };
    });
    for (const plane of scene.planes) result.push({
      id: "layer:" + plane.layer, text: "Layer " + plane.layer,
      position: [-plane.width / 2 + 0.5, plane.y + 0.15, -plane.depth / 2 + 0.5],
      priority: 0, kind: "layer",
    });
    const nodes = new Map(scene.nodes.map((node) => [node.file, node]));
    for (const edge of scene.edges) {
      const key = JSON.stringify([edge.source, edge.target]);
      const state = focus.edges.get(key);
      const count = linkCounts.get(key) ?? 1;
      if (!state?.related && count <= 1) continue;
      const from = nodes.get(edge.source)!.position;
      const to = nodes.get(edge.target)!.position;
      result.push({
        id: "line:" + key, text: state?.related ? "Line " + state.lineLabel : count + " links",
        position: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.15, (from[2] + to[2]) / 2],
        priority: 2, kind: "line",
      });
    }
    return result;
  }, [scene, focus, names, linkCounts]);

  useFrame(({ camera, size }) => {
    if (!size.width || !size.height) return;
    const screen: ScreenLabel[] = [];
    const point = new Vector3();
    for (const [id, entry] of entries.current) {
      const { sprite, width, height, priority } = entry;
      point.copy(sprite.position).project(camera);
      sprite.scale.set(
        2 * width / (size.width * camera.projectionMatrix.elements[0]),
        2 * height / (size.height * camera.projectionMatrix.elements[5]), 1,
      );
      sprite.visible = point.z >= -1 && point.z <= 1;
      if (sprite.visible) screen.push({
        id, x: (point.x + 1) * size.width / 2, y: (1 - point.y) * size.height / 2,
        width, height, priority,
      });
    }
    const visible = visibleLabels(screen, size.width, size.height);
    for (const [id, entry] of entries.current) entry.sprite.visible = visible.has(id);
  });

  return <>{labels.map((label) => <LabelSprite key={label.id} label={label} entries={entries.current} />)}</>;
}
