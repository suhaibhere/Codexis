import { forwardToApi } from "../../../lib/backend";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return forwardToApi("/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: await request.text(),
  });
}
