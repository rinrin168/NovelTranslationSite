import { getChapter, getTranslation } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";
import { translationView } from "@/lib/views";

/** Status and finished paragraphs, polled by the reader every two seconds. */
export async function GET(_request: Request, ctx: RouteContext<"/api/translations/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const translation = isUuid(id) ? await getTranslation(db(), id) : null;
  const chapter = translation ? await getChapter(db(), translation.chapterId) : null;
  if (!translation || !chapter) return fail(404, "Translation not found.");
  return Response.json(await translationView(chapter, translation), {
    headers: { "Cache-Control": "no-store" },
  });
}
