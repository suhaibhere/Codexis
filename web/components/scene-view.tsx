"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Box3, DoubleSide, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { Graph } from "../lib/graph";
import { sceneData, type Position } from "../lib/scene-data";
import { sceneEdgeKey, sceneFocus } from "../lib/scene-focus";

type Scene = ReturnType<typeof sceneData>;
const up = new Vector3(0, 1, 0);
const colours = { node: "#72c6b5", edge: "#70858b", cycle: "#e8a65c", plane: "#72c6b5" };

function CameraControls({ scene, fitVersion }: { scene: Scene; fitVersion: number }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !controls.current || !scene.nodes.length) return;
    const bounds = new Box3();
    for (const node of scene.nodes) bounds.expandByPoint(new Vector3(...node.position));
    bounds.expandByScalar(1.5);
    const centre = bounds.getCenter(new Vector3());
    const radius = bounds.getSize(new Vector3()).length() / 2;
    const vertical = camera.fov * Math.PI / 180;
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * camera.aspect);
    const distance = radius / Math.sin(Math.min(vertical, horizontal) / 2) * 1.15;
    camera.position.copy(centre).add(new Vector3(1, 0.85, 1.35).normalize().multiplyScalar(distance));
    camera.near = Math.max(0.01, distance / 1000);
    camera.far = Math.max(1000, distance * 10);
    camera.updateProjectionMatrix();
    controls.current.target.copy(centre);
    controls.current.update();
  }, [camera, scene, fitVersion, size.width, size.height]);
  return <OrbitControls ref={controls} makeDefault enableDamping={false} />;
}

function Arrow({ from, to, targetRadius, cycle, typeOnly, related, dimmed, lineLabel }: {
  from: Position; to: Position; targetRadius: number; cycle: boolean; typeOnly: boolean;
  related: boolean; dimmed: boolean; lineLabel: string;
}) {
  const geometry = useMemo(() => {
    const start = new Vector3(...from);
    const direction = new Vector3(...to).sub(start);
    const distance = direction.length();
    if (!distance) return null;
    direction.normalize();
    const length = Math.max(0, distance - targetRadius - 0.4);
    return {
      start: start.addScaledVector(direction, 0.35),
      rotation: new Quaternion().setFromUnitVectors(up, direction),
      length: Math.max(0, length - 0.35),
    };
  }, [from, to, targetRadius]);
  if (!geometry) return null;
  const colour = related ? colours.node : cycle ? colours.cycle : colours.edge;
  const opacity = dimmed ? 0.12 : typeOnly ? 0.35 : 1;
  return (
    <group position={geometry.start} quaternion={geometry.rotation}>
      <mesh position={[0, Math.max(0, geometry.length - 0.3) / 2, 0]}>
        <cylinderGeometry args={[0.025, 0.025, Math.max(0.01, geometry.length - 0.3), 6]} />
        <meshBasicMaterial color={colour} transparent opacity={opacity * 0.8} />
      </mesh>
      <mesh position={[0, geometry.length - 0.15, 0]}>
        <coneGeometry args={[0.12, 0.3, 8]} />
        <meshBasicMaterial color={colour} transparent opacity={opacity} />
      </mesh>
      {related && <Html position={[0, geometry.length / 2, 0]} center zIndexRange={[6, 3]} style={{ pointerEvents: "none" }}>
        <span className="scene-line-label">Line {lineLabel}</span>
      </Html>}
    </group>
  );
}

export default function SceneView({ graph, selected, highlighted, onSelect }: {
  graph: Graph; selected: string; highlighted: string[] | null; onSelect: (file: string) => void;
}) {
  const scene = useMemo(() => sceneData(graph.files, graph.dependencies, graph.cycles), [graph]);
  const focus = useMemo(() => sceneFocus(graph, selected, highlighted), [graph, selected, highlighted]);
  const nodes = useMemo(() => new Map(scene.nodes.map((node) => [node.file, node])), [scene]);
  const [fitVersion, setFitVersion] = useState(0);
  if (!scene.nodes.length) return <p>No source files found.</p>;
  return (
    <section className="graph-view" aria-label="3D dependency graph">
      <div className="graph-header">
        <span className="graph-hint">Drag to rotate / Scroll to zoom / Right-drag to pan</span>
        <button className="scene-fit" onClick={() => setFitVersion((n) => n + 1)}>Fit</button>
      </div>
      <div className="scene-canvas">
        <Canvas camera={{ position: [10, 10, 10], fov: 45 }} dpr={[1, 2]}>
          <ambientLight intensity={1.5} />
          <directionalLight position={[5, 12, 8]} intensity={2} />
          <CameraControls scene={scene} fitVersion={fitVersion} />
          {scene.planes.map((plane) => (
            <group key={plane.layer} position={[0, plane.y, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[plane.width, plane.depth]} />
                <meshBasicMaterial color={colours.plane} transparent opacity={0.055} side={DoubleSide} depthWrite={false} />
              </mesh>
              <Html position={[-plane.width / 2, 0.05, -plane.depth / 2]} zIndexRange={[1, 0]}>
                <span className="scene-layer">Layer {plane.layer}</span>
              </Html>
            </group>
          ))}
          {scene.edges.map((edge) => {
            const from = nodes.get(edge.source)!;
            const to = nodes.get(edge.target)!;
            const state = focus.edges.get(sceneEdgeKey(edge.source, edge.target))!;
            return <Arrow key={JSON.stringify([edge.source, edge.target])} from={from.position} to={to.position}
              targetRadius={to.radius} cycle={edge.cycle} typeOnly={edge.typeOnly} {...state} />;
          })}
          {scene.nodes.map((node) => {
            const state = focus.nodes.get(node.file)!;
            return (
            <group key={node.file} position={node.position}>
              <mesh onClick={(event) => { event.stopPropagation(); onSelect(node.file); }}>
                <sphereGeometry args={[node.radius, 18, 14]} />
                <meshStandardMaterial color={state.selected || state.highlighted ? "#b5f3e5" : node.cycle ? colours.cycle : colours.node}
                  emissive={state.selected ? "#245b50" : "#000000"}
                  transparent opacity={state.dimmed ? 0.12 : node.isolated && !state.selected ? 0.35 : 1} />
              </mesh>
              <Html position={[0, node.radius + 0.35, 0]} center zIndexRange={[5, 2]} style={{ pointerEvents: "none" }}>
                <span className={`scene-label${state.dimmed ? " scene-dimmed" : ""}`} title={node.file}>{node.file}</span>
              </Html>
            </group>
            );
          })}
        </Canvas>
      </div>
    </section>
  );
}
