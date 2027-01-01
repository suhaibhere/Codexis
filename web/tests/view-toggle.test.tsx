import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ViewToggle } from "../components/view-toggle";

it("exposes the active 3D or 2D view to assistive technology", () => {
  const html = renderToStaticMarkup(<ViewToggle view="3d" onChange={() => {}} />);
  expect(html).toContain('aria-pressed="true">3D');
  expect(html).toContain('aria-pressed="false">2D');
});
