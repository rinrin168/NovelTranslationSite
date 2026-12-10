import { z } from "zod";
import { getChapter, retranslate } from "@nt/db";
import { chineseShare, LIMITS, parsePastedChapter, Quality } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

const Body = z.object({ text: z.string(), quality: Quality });

/** Translate a chapter again, with the original text as edited by the reader. */
export async function POST(request: Request, ctx: RouteContext<"/api/chapters/[id]/retranslate">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await getChapter(db(), id))) return fail(404, "Chapter not found.");
  const body = await readBody(request, Body);
  if ("response" in body) return body.response;

  const { title, paragraphs } = parsePastedChapter(body.data.text);
  const all = paragraphs.map((p) => p.text).join("");
  if (paragraphs.length === 0) return fail(400, "Paste the chapter text.", "text");
  if (all.length > LIMITS.maxChapterChars) return fail(400, "This chapter is over 30,000 characters. Split it into two chapters.", "text");
  if (chineseShare(all) < 0.5) return fail(400, "This doesn't look like Chinese text.", "text");

  const ids = await retranslate(db(), id, { title, paragraphs, quality: body.data.quality });
  if (!ids) return fail(409, "This chapter is still being translated. Try again when it has finished.");
  // If this fails the worker still finds the chapter when it starts.
  await queueTranslation(ids.translationId).catch((e) => console.error("Could not queue:", e.message));
  return Response.json({ chapterId: id, translationId: ids.translationId }, { status: 202 });
}
