import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WorkspaceLayout } from "../components/workspace-layout";

describe("workspace layout", () => {
  it("renders the top bar, sidebar, main view and details panel", () => {
    const html = renderToStaticMarkup(
      <WorkspaceLayout toolbar="Toolbar" sidebar="Sidebar" details="Details">
        Graph view
      </WorkspaceLayout>,
    );
    expect(html).toContain("<header");
    expect(html).toContain("<aside");
    expect(html).toContain("<main");
    expect(html).toContain("Graph view");
    expect(html).toContain("Details");
  });
});
