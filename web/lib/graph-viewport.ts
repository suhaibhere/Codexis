import type { Core } from "cytoscape";

export function graphKeyAction(key: string) {
  const actions: Record<string, string> = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    "+": "zoom-in", "=": "zoom-in", "-": "zoom-out", "0": "fit", Escape: "clear",
  };
  return actions[key] ?? null;
}

export function fitGraph(cy: Core) {
  cy.fit(cy.elements(), 32);
  if (cy.zoom() > 3) {
    cy.zoom({ level: 3, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
  }
}
