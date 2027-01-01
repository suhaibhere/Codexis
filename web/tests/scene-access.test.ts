import { expect, it } from "vitest";
import { probeWebGL, sceneKeyAction } from "../lib/scene-access";

it("falls back when WebGL2 is unavailable or throws", () => {
  expect(probeWebGL(() => null)).toBe(false);
  expect(probeWebGL(() => { throw new Error("unavailable"); })).toBe(false);
  expect(probeWebGL(() => ({}))).toBe(true);
});

it("maps keyboard controls for rotation, panning, zoom and fit", () => {
  expect(sceneKeyAction("ArrowLeft", false)).toBe("rotate-left");
  expect(sceneKeyAction("ArrowUp", true)).toBe("pan-up");
  expect(sceneKeyAction("+", false)).toBe("zoom-in");
  expect(sceneKeyAction("-", false)).toBe("zoom-out");
  expect(sceneKeyAction("0", false)).toBe("fit");
  expect(sceneKeyAction("Escape", false)).toBe("clear");
  expect(sceneKeyAction("Tab", false)).toBeNull();
});
