import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SpaceBackground } from "../components/space-background";

it("renders the decorative sky hidden from assistive technology", () => {
  const html = renderToStaticMarkup(<SpaceBackground />);
  expect(html).toContain('class="sky" aria-hidden="true"');
  expect(html).toContain('class="dust far"');
  expect(html).toContain('class="dust near"');
  expect((html.match(/<b>/g) ?? [])).toHaveLength(5);
});
