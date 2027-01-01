export function probeWebGL(getContext: () => unknown): boolean {
  try {
    return Boolean(getContext());
  } catch {
    return false;
  }
}

export function sceneKeyAction(key: string, shift: boolean) {
  switch (key) {
    case "ArrowLeft": return shift ? "pan-left" : "rotate-left";
    case "ArrowRight": return shift ? "pan-right" : "rotate-right";
    case "ArrowUp": return shift ? "pan-up" : "rotate-up";
    case "ArrowDown": return shift ? "pan-down" : "rotate-down";
    case "+": case "=": return "zoom-in";
    case "-": case "_": return "zoom-out";
    case "0": return "fit";
    case "Escape": return "clear";
    default: return null;
  }
}
