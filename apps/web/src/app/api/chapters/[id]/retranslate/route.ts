import { z } from "zod";
import { getChapter, retranslate } from "@nt/db";
import { FetchError, fetchChapter } from "@nt/extract";
import { chineseShare, LIMITS, numberParagraphs, type Para, parsePastedChapter, Quality, webUrl } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

// Either the page behind a link is read again, or the text is the reader's own.
const Body = z.discriminatedUnion("source", [
  z.object({ source: z.literal("link"), url: webUrl, quality: Quality }),
  z.object({ source: z.literal("text"), text: z.string(), url: z.union([webUrl, z.literal("")]).optional(), quality: Quality }),
]);

/** Translate a chapter again, with the original text as edited by the reader. */
export async function POST(request: Request, ctx: RouteContext<"/api/chapters/[id]/retranslate">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const chapter = isUuid(id) ? await getChapter(db(), id) : null;
  if (!chapter) return fail(404, "Chapter not found.");
  const body = await readBody(request, Body);
  if ("response" in body) return body.response;

  let title: string | null;
  let paragraphs: Para[];
  let link: { sourceUrl: string | null; nextUrl: string | null } | undefined;
  if (body.data.source === "link") {
    const blocked = (process.env.BLOCKED_SITES ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    try {
      const page = await fetchChapter(body.data.url, { blocked });
      title = page.title;
      paragraphs = numberParagraphs(page.paragraphs);
      link = { sourceUrl: page.url, nextUrl: page.nextUrl };
    } catch (e) {
      if (e instanceof FetchError) return fail(422, `${e.message} You can paste the chapter text instead.`, "url");
      console.error("Fetch failed:", e);
      return fail(502, "That page couldn't be read.", "url");
    }
  } else {
    ({ title, paragraphs } = parsePastedChapter(body.data.text));
    const url = body.data.url;
    // A different link means the saved "next chapter" link no longer fits, so it is dropped.
    if (url !== undefined && (url || null) !== (chapter.sourceUrl ?? null)) link = { sourceUrl: url || null, nextUrl: null };
  }
  const all = paragraphs.map((p) => p.text).join("");
  if (paragraphs.length === 0) return fail(400, "Paste the chapter text.", "text");
  if (all.length > LIMITS.maxChapterChars) return fail(400, "This chapter is over 30,000 characters. Split it into two chapters.", "text");
  if (chineseShare(all) < 0.5) return fail(400, "This doesn't look like Chinese text.", "text");

  const ids = await retranslate(db(), id, { title, paragraphs, quality: body.data.quality, ...link });
  if (!ids) return fail(409, "This chapter is still being translated. Try again when it has finished.");
  // If this fails the worker still finds the chapter when it starts.
  await queueTranslation(ids.translationId).catch((e) => console.error("Could not queue:", e.message));
  return Response.json({ chapterId: id, translationId: ids.translationId }, { status: 202 });
}
