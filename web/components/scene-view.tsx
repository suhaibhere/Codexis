"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Box3, BufferGeometry, DoubleSide, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { Graph } from "../lib/graph";
import { sceneData, type Position } from "../lib/scene-data";
import { sceneEdgeKey, sceneFocus } from "../lib/scene-focus";
import { fitDistance, planeCorners } from "../lib/scene-layout";
import { SceneLabels } from "./scene-labels";

type Scene = ReturnType<typeof sceneData>;
const up = new Vector3(0, 1, 0);
const colours = { node: "#72c6b5", edge: "#70858b", cycle: "#e8a65c", plane: "#72c6b5" };

function CameraControls({ scene, fitVersion }: { scene: Scene; fitVersion: number }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const initialized = useRef(false);
  const { camera, size } = useThree();
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !controls.current || !scene.nodes.length) return;
    const corners = planeCorners(scene.planes);
    const bounds = new Box3().setFromPoints(corners.map((point) => new Vector3(...point)));
    const centre = bounds.getCenter(new Vector3());
    const direction = initialized.current
      ? camera.position.clone().sub(controls.current.target).normalize()
      : new Vector3(1, 0.85, 1.35).normalize();
    const distance = fitDistance(corners, centre.toArray(), direction.toArray(), camera.fov, camera.aspect);
    camera.position.copy(centre).addScaledVector(direction, distance);
    camera.near = Math.max(0.01, distance / 1000);
    camera.far = Math.max(1000, distance * 10);
    camera.updateProjectionMatrix();
    controls.current.target.copy(centre);
    controls.current.update();
    initialized.current = true;
  }, [camera, scene, fitVersion, size.width, size.height]);
  return <OrbitControls ref={controls} makeDefault enableDamping={false} />;
}

function LayerPlane({ plane }: { plane: Scene["planes"][number] }) {
  const { width, depth, y } = plane;
  const outline = useMemo(() => new BufferGeometry().setFromPoints([
    new Vector3(-width / 2, 0.01, -depth / 2), new Vector3(width / 2, 0.01, -depth / 2),
    new Vector3(width / 2, 0.01, -depth / 2), new Vector3(width / 2, 0.01, depth / 2),
    new Vector3(width / 2, 0.01, depth / 2), new Vector3(-width / 2, 0.01, depth / 2),
    new Vector3(-width / 2, 0.01, depth / 2), new Vector3(-width / 2, 0.01, -depth / 2),
  ]), [width, depth]);
  useEffect(() => () => outline.dispose(), [outline]);
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color={colours.plane} transparent opacity={0.09} side={DoubleSide} depthWrite={false} />
      </mesh>
      <lineSegments geometry={outline}>
        <lineBasicMaterial color={colours.plane} transparent opacity={0.55} />
      </lineSegments>
    </group>
  );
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
          {scene.planes.map((plane) => <LayerPlane key={plane.layer} plane={plane} />)}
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
            </group>
            );
          })}
          <SceneLabels scene={scene} focus={focus} />
        </Canvas>
      </div>
    </section>
  );
}
