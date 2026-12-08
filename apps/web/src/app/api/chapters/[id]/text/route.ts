import { z } from "zod";
import { chapters, eq, getChapter, getReaderChapter, hashParagraphs, translations } from "@nt/db";
import { chineseShare, LIMITS, parsePastedChapter } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

const Body = z.object({ text: z.string() });

/** Supply the chapter text after the status became needs_text. */
export async function POST(request: Request, ctx: RouteContext<"/api/chapters/[id]/text">) {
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

  const found = await getReaderChapter(db(), id);
  if (!found?.translation) return fail(404, "Chapter not found.");
  await db().transaction(async (tx) => {
    await tx
      .update(chapters)
      .set({ rawTitle: title ?? found.chapter.rawTitle, rawParagraphs: paragraphs, rawHash: hashParagraphs(paragraphs) })
      .where(eq(chapters.id, id));
    await tx
      .update(translations)
      .set({ status: "queued", errorCode: null, paragraphs: [], title: null, warnings: [] })
      .where(eq(translations.id, found.translation!.id));
  });
  await queueTranslation(found.translation.id).catch((e) => console.error("Could not queue:", e.message));
  return Response.json({ chapterId: id, translationId: found.translation.id }, { status: 202 });
}
