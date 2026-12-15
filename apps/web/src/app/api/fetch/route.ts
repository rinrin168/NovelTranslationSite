import { findChapterByUrl, getNovel } from "@nt/db";
import { FetchError, fetchChapter } from "@nt/extract";
import { FetchBody } from "@nt/shared";
import { fail, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Get a chapter's text from a link, to be checked before it is translated. Nothing is saved. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  // Requiring this type stops other websites from making this computer fetch pages.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415, "Send JSON.");
  const body = await readBody(request, FetchBody);
  if ("response" in body) return body.response;
  const { novelId, url } = body.data;
  if (!(await getNovel(db(), novelId))) return fail(404, "Choose a novel.", "novelId");

  // A link already added opens the saved chapter and costs nothing.
  const saved = await findChapterByUrl(db(), novelId, url);
  if (saved) return Response.json({ chapterId: saved });

  const blocked = (process.env.BLOCKED_SITES ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  try {
    const chapter = await fetchChapter(url, { blocked });
    return Response.json({
      url: chapter.url,
      nextUrl: chapter.nextUrl,
      title: chapter.title,
      text: chapter.paragraphs.join("\n"),
    });
  } catch (e) {
    if (e instanceof FetchError) return fail(422, e.message, "url");
    console.error("Fetch failed:", e);
    return fail(502, "That page couldn't be read.", "url");
  }
}
