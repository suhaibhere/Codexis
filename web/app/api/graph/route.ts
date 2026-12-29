import { forwardToApi } from "../../../lib/backend";

export const dynamic = "force-dynamic";

export async function GET() {
  return forwardToApi("/samples/cycle/graph");
}
