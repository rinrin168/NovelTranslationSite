import { requeueFlagged } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

/** Translate the paragraphs marked as bad again. The worker redoes only the parts they are in. */
export async function POST(_request: Request, ctx: RouteContext<"/api/translations/[id]/retranslate-flagged">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Translation not found.");
  const count = await requeueFlagged(db(), id);
  if (count === null) return fail(409, "Nothing is marked, or the chapter is still being translated.");
  // If this fails the worker still finds the chapter when it starts.
  await queueTranslation(id).catch((e) => console.error("Could not queue:", e.message));
  return Response.json({ translationId: id, paragraphs: count }, { status: 202 });
}
