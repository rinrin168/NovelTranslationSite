import { getNovel } from "@nt/db";
import { CreateChapterBody, numberParagraphs, parsePastedChapter } from "@nt/shared";
import { fail, readBody } from "@/lib/api";
import { addChapterFrom } from "@/lib/add-chapter";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Add a chapter from pasted or fetched text. Returns at once; the worker translates it. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const body = await readBody(request, CreateChapterBody);
  if ("response" in body) return body.response;
  const input = body.data;

  const novel = await getNovel(db(), input.novelId);
  if (!novel) return fail(404, "Choose a novel.", "novelId");

  const { title, paragraphs } =
    input.paragraphs !== undefined
      ? { title: input.title?.trim() || null, paragraphs: numberParagraphs(input.paragraphs) }
      : parsePastedChapter(input.text ?? "", input.title);
  return addChapterFrom({ novelId: novel.id, title, paragraphs, quality: input.quality, url: input.url ?? null, nextUrl: input.nextUrl ?? null });
}
