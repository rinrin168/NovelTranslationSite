import { startTranslation } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

/** Translate a chapter that has not been translated yet. */
export async function POST(_request: Request, ctx: RouteContext<"/api/chapters/[id]/translate">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Chapter not found.");
  const translationId = await startTranslation(db(), id);
  if (!translationId) return fail(409, "This chapter is already being translated, or was not found.");
  await queueTranslation(translationId).catch((e) => console.error("Could not queue:", e.message));
  return Response.json({ translationId }, { status: 202 });
}
