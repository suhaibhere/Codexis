import { afterEach, expect, it, vi } from "vitest";
import { forwardToApi } from "../lib/backend";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses the configured API address for requests", async () => {
  vi.stubEnv("CODEXIS_API_URL", "http://localhost:9000/");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetcher);
  await forwardToApi("/health");
  expect(fetcher).toHaveBeenCalledWith("http://localhost:9000/health", { cache: "no-store" });
});

it("defaults to the local API address", async () => {
  vi.stubEnv("CODEXIS_API_URL", "");
  const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetcher);
  await forwardToApi("/health");
  expect(fetcher).toHaveBeenCalledWith("http://127.0.0.1:8000/health", { cache: "no-store" });
});
