import { forwardToApi } from "../../../lib/backend";
import { rejectRequest } from "../../../lib/guard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectRequest(request);
  if (rejected) return rejected;
  return forwardToApi("/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: await request.text(),
  });
}
