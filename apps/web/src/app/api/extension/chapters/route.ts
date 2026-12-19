import { getNovel } from "@nt/db";
import { extractChapter, FetchError, type Chapter } from "@nt/extract";
import { numberParagraphs, Quality, webUrl } from "@nt/shared";
import { z } from "zod";
import { fail, readBody } from "@/lib/api";
import { addChapterFrom } from "@/lib/add-chapter";
import { denyUnlessExtension } from "@/lib/extension-auth";
import { db } from "@/lib/server";

const MAX_HTML = 4_000_000;

const Body = z.object({
  novelId: z.uuid(),
  url: webUrl,
  html: z.string().min(1).max(MAX_HTML),
  quality: Quality.default("standard"),
});

/**
 * A chapter the reader opened in their own browser. The extension sends the page as it looks there, so sites
 * that turn away our own fetching still work, because the reader's browser is the one that was let in.
 */
export async function POST(request: Request) {
  const denied = denyUnlessExtension(request);
  if (denied) return denied;
  const body = await readBody(request, Body);
  if ("response" in body) return body.response;
  const { novelId, url, html, quality } = body.data;

  const novel = await getNovel(db(), novelId);
  if (!novel) return fail(404, "That novel wasn't found.");

  let chapter: Chapter;
  try {
    chapter = extractChapter(html, url);
  } catch (e) {
    // "No full chapter was found", or too long: say so, so the reader knows to open the chapter page itself.
    if (e instanceof FetchError) return fail(422, e.message);
    throw e;
  }
  if (chapter.paragraphs.length === 0) return fail(422, "No chapter text was found on this page.");
  const added = await addChapterFrom({
    novelId: novel.id,
    title: chapter.title,
    paragraphs: numberParagraphs(chapter.paragraphs),
    quality,
    url,
    nextUrl: chapter.nextUrl,
  });
  if (!added.ok) return added;
  const ids = (await added.json()) as { chapterId: string; translationId: string; existing: boolean };
  return Response.json({ ...ids, title: chapter.title, nextUrl: chapter.nextUrl, paragraphs: chapter.paragraphs.length }, { status: 202 });
}
