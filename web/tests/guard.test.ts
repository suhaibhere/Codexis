import { afterEach, describe, expect, it, vi } from "vitest";
import { rejectRequest } from "../lib/guard";

function request(headers: Record<string, string>) {
  return new Request("http://localhost:3000/api/analyze", {
    method: "POST",
    headers: { host: "localhost:3000", "content-type": "application/json", ...headers },
  });
}

describe("relay guard", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts the app's own request", () => {
    expect(rejectRequest(request({ "sec-fetch-site": "same-origin" }))).toBeNull();
    expect(rejectRequest(request({ host: "127.0.0.1:3000" }))).toBeNull();
  });

  it("rejects requests sent by another website", () => {
    expect(rejectRequest(request({ "sec-fetch-site": "cross-site" }))?.status).toBe(403);
    expect(rejectRequest(request({ "content-type": "text/plain" }))?.status).toBe(415);
  });

  it("rejects unknown hosts unless configured", () => {
    expect(rejectRequest(request({ host: "attacker.example" }))?.status).toBe(403);
    vi.stubEnv("CODEXIS_ALLOWED_HOSTS", "codexis.example");
    expect(rejectRequest(request({ host: "codexis.example" }))).toBeNull();
  });
});
