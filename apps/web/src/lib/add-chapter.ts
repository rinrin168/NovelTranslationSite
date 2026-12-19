import "server-only";
import { addPastedChapter } from "@nt/db";
import { chineseShare, LIMITS, type Para, type Quality } from "@nt/shared";
import { fail } from "@/lib/api";
import { db, queueTranslation } from "@/lib/server";

/** Check a chapter's text, save it and queue its translation. Returns at once; the worker translates it. */
export async function addChapterFrom(input: {
  novelId: string;
  title: string | null;
  paragraphs: Para[];
  quality: Quality;
  url: string | null;
  nextUrl: string | null;
}) {
  const all = input.paragraphs.map((p) => p.text).join("");
  if (input.paragraphs.length === 0) return fail(400, "Paste the chapter text.", "text");
  if (all.length > LIMITS.maxChapterChars) {
    return fail(400, "This chapter is over 30,000 characters. Split it into two chapters.", "text");
  }
  if (chineseShare(all) < 0.5) return fail(400, "This doesn't look like Chinese text.", "text");

  const ids = await addPastedChapter(db(), {
    novelId: input.novelId,
    title: input.title,
    paragraphs: input.paragraphs,
    quality: input.quality,
    sourceUrl: input.url,
    nextUrl: input.nextUrl,
  });
  if (!ids.existing) {
    // If this fails the worker still finds the chapter when it starts, so the add stands.
    await queueTranslation(ids.translationId).catch((e) => console.error("Could not queue:", e.message));
  }
  return Response.json({ chapterId: ids.chapterId, translationId: ids.translationId, existing: ids.existing }, { status: 202 });
}
