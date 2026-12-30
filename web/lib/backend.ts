export async function forwardToApi(path: string, options: RequestInit = {}): Promise<Response> {
  try {
    const apiUrl = (process.env.CODEXIS_API_URL?.trim() || "http://127.0.0.1:8000").replace(/\/+$/, "");
    const response = await fetch(apiUrl + path, {
      ...options,
      cache: "no-store",
    });
    return new Response(response.body, {
      status: response.status,
      headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json({ detail: "The local Codexis API is unavailable." }, { status: 503 });
  }
}
