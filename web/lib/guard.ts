// Only the app's own page may start an analysis.
export function rejectRequest(request: Request): Response | null {
  const allowed = (process.env.CODEXIS_ALLOWED_HOSTS || "localhost,127.0.0.1")
    .split(",")
    .map((host) => host.trim().toLowerCase());
  const host = (request.headers.get("host") ?? "").toLowerCase().replace(/:\d+$/, "");
  const site = request.headers.get("sec-fetch-site");
  if (!allowed.includes(host) || (site !== null && site !== "same-origin")) {
    return Response.json({ detail: "Request not allowed." }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return Response.json({ detail: "Send JSON." }, { status: 415 });
  }
  return null;
}
