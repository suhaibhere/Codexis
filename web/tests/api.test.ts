import { describe, expect, it, vi } from "vitest";
import { loadSampleGraph } from "../lib/api";

describe("workspace API", () => {
  it("loads the bundled graph without imposing a client timeout", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ files: ["a.py"], dependencies: [] }), { status: 200 }),
    );
    const graph = await loadSampleGraph(fetcher);
    expect(fetcher).toHaveBeenCalledWith("/api/graph", { cache: "no-store" });
    expect(graph.files).toEqual(["a.py"]);
  });
});
