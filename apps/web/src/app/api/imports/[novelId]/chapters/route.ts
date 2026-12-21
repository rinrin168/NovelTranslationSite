import { addImportedChapters, getNovel } from "@nt/db";
import { chineseShare, ImportChaptersBody, LIMITS } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

/** Add a batch of chapters from an imported book, in order. */
export async function POST(request: Request, ctx: RouteContext<"/api/imports/[novelId]/chapters">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { novelId } = await ctx.params;
  if (!isUuid(novelId)) return fail(404, "Novel not found.");
  const body = await readBody(request, ImportChaptersBody);
  if ("response" in body) return body.response;

  const novel = await getNovel(db(), novelId);
  if (!novel) return fail(404, "Novel not found.");

  for (const [i, chapter] of body.data.chapters.entries()) {
    const text = chapter.paragraphs.join("");
    if (!novel.asIs && text.length > LIMITS.maxChapterChars) return fail(400, `Chapter ${i + 1} of this batch is over 30,000 characters.`);
    if (!novel.asIs && chineseShare(text) < 0.3) return fail(400, `Chapter ${i + 1} of this batch doesn't look like Chinese text.`);
  }

  const result = await addImportedChapters(db(), { novelId, chapters: body.data.chapters, translateFirst: body.data.translateFirst });
  if (!result) return fail(404, "Novel not found.");
  // If queueing fails the worker still finds queued translations when it starts, so the import stands.
  await Promise.all(result.queue.map((id) => queueTranslation(id).catch((e) => console.error("Could not queue:", e.message))));
  return Response.json({ added: result.added, queued: result.queue.length }, { status: 201 });
}
