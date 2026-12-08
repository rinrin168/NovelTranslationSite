import { addPastedChapter, getNovel } from "@nt/db";
import { chineseShare, CreateChapterBody, LIMITS, numberParagraphs, parsePastedChapter } from "@nt/shared";
import { fail, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

/** Add a chapter from pasted text. Returns at once; the worker translates it. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const body = await readBody(request, CreateChapterBody);
  if ("response" in body) return body.response;
  const input = body.data;

  if (input.url && input.text === undefined && input.paragraphs === undefined) {
    return fail(400, "Adding from a link comes in a later version. Paste the chapter text instead.", "text");
  }
  const novel = await getNovel(db(), input.novelId);
  if (!novel) return fail(404, "Choose a novel.", "novelId");

  const { title, paragraphs } =
    input.paragraphs !== undefined
      ? { title: input.title?.trim() || null, paragraphs: numberParagraphs(input.paragraphs) }
      : parsePastedChapter(input.text ?? "", input.title);
  const all = paragraphs.map((p) => p.text).join("");
  if (paragraphs.length === 0) return fail(400, "Paste the chapter text.", "text");
  if (all.length > LIMITS.maxChapterChars) {
    return fail(400, "This chapter is over 30,000 characters. Split it into two chapters.", "text");
  }
  if (chineseShare(all) < 0.5) return fail(400, "This doesn't look like Chinese text.", "text");

  const ids = await addPastedChapter(db(), {
    novelId: novel.id,
    title,
    paragraphs,
    quality: input.quality,
    sourceUrl: input.url ?? null,
  });
  if (!ids.existing) {
    // If this fails the worker still finds the chapter when it starts, so the add stands.
    await queueTranslation(ids.translationId).catch((e) => console.error("Could not queue:", e.message));
  }
  return Response.json({ chapterId: ids.chapterId, translationId: ids.translationId }, { status: 202 });
}
