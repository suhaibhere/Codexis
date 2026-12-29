import type { ReactNode } from "react";

type Props = {
  toolbar: ReactNode;
  sidebar: ReactNode;
  details: ReactNode;
  children: ReactNode;
};

export function WorkspaceLayout({ toolbar, sidebar, details, children }: Props) {
  return (
    <div className="workspace">
      <a className="skip-link" href="#graph-workspace">Skip to graph workspace</a>
      <header className="toolbar">{toolbar}</header>
      <div className="workspace-body">
        <aside className="sidebar" aria-label="Project sidebar">{sidebar}</aside>
        <main className="canvas" id="graph-workspace" tabIndex={-1}>{children}</main>
        <aside className="details" aria-label="File details">{details}</aside>
      </div>
    </div>
  );
}
