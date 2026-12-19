import { deleteVocab } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/vocab/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await deleteVocab(db(), id))) return fail(404, "Word not found.");
  return new Response(null, { status: 204 });
}
