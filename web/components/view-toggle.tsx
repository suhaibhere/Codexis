export type ViewMode = "2d" | "3d";

export function ViewToggle({ view, onChange }: { view: ViewMode; onChange: (view: ViewMode) => void }) {
  return (
    <div className="view-toggle" role="group" aria-label="Graph view">
      <button aria-pressed={view === "3d"} onClick={() => onChange("3d")}>3D</button>
      <button aria-pressed={view === "2d"} onClick={() => onChange("2d")}>2D</button>
    </div>
  );
}
