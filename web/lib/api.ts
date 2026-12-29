import type { Graph } from "./graph";

export async function loadSampleGraph(fetcher: typeof fetch = fetch): Promise<Graph> {
  const response = await fetcher("/api/graph", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load the local API graph.");
  return response.json() as Promise<Graph>;
}

export async function analyzeRepository(url: string, fetcher: typeof fetch = fetch): Promise<Graph> {
  const response = await fetcher("/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!response.ok) {
    const body: { detail?: unknown } = await response.json().catch(() => ({}));
    throw new Error(typeof body.detail === "string" ? body.detail : "Repository analysis failed.");
  }
  return response.json() as Promise<Graph>;
}
