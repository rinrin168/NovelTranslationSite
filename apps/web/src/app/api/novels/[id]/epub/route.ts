import { getCover, getNovel, listChapters } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { buildEpub } from "@/lib/epub";
import { db } from "@/lib/server";

/** The translated chapters of a novel as an ePub book, for an e-reader app. */
export async function GET(_request: Request, ctx: RouteContext<"/api/novels/[id]/epub">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const novel = isUuid(id) ? await getNovel(db(), id) : null;
  if (!novel) return fail(404, "Novel not found.");

  const chapters = (await listChapters(db(), id))
    .filter((c) => c.translation?.status === "done")
    .map((c) => ({
      position: c.position,
      title: c.translation!.title?.trim() || `Chapter ${c.position}`,
      paragraphs: c.translation!.paragraphs.map((p) => p.text),
    }));
  if (chapters.length === 0) return fail(409, "No chapter is translated yet.");

  const book = buildEpub({ id: novel.id, title: novel.title, description: novel.description, coverJpegBase64: await getCover(db(), id), chapters });
  const name = `${novel.title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "novel"}.epub`;
  return new Response(Buffer.from(book), {
    headers: {
      "Content-Type": "application/epub+zip",
      "Content-Disposition": `attachment; filename="novel.epub"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "no-store",
    },
  });
}
