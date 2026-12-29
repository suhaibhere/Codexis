import type { Graph } from "./graph";

export async function loadSampleGraph(fetcher: typeof fetch = fetch): Promise<Graph> {
  const response = await fetcher("/api/graph", { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load the local API graph.");
  return response.json() as Promise<Graph>;
}
