import { eq, getTranslation, translations } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

/** Try again after a failure. Finished parts are kept; the worker continues from the next one. */
export async function POST(_request: Request, ctx: RouteContext<"/api/translations/[id]/resume">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const translation = isUuid(id) ? await getTranslation(db(), id) : null;
  if (!translation) return fail(404, "Translation not found.");
  if (translation.status === "done") return Response.json({ translationId: id });
  if (translation.errorCode === "too_long") {
    return fail(400, "This chapter is over 30,000 characters. Split it into two chapters.");
  }
  await db().update(translations).set({ status: "queued", errorCode: null }).where(eq(translations.id, id));
  await queueTranslation(id).catch((e) => console.error("Could not queue:", e.message));
  return Response.json({ translationId: id }, { status: 202 });
}
