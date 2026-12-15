import { getBatch } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** How a batch is going, polled by the novel page. */
export async function GET(_request: Request, ctx: RouteContext<"/api/batches/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const batch = isUuid(id) ? await getBatch(db(), id) : null;
  if (!batch) return fail(404, "Not found.");
  const { status, added, total, message } = batch;
  return Response.json({ id, status, added, total, message }, { headers: { "Cache-Control": "no-store" } });
}
