import { createNovel, listNovels } from "@nt/db";
import { CreateNovelBody } from "@nt/shared";
import { readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

export async function GET() {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const novels = await listNovels(db());
  return Response.json(
    novels.map((n) => ({ id: n.id, title: n.title, originalTitle: n.originalTitle, chapterCount: n.chapterCount })),
  );
}

export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const body = await readBody(request, CreateNovelBody);
  if ("response" in body) return body.response;
  const novel = await createNovel(db(), body.data);
  return Response.json({ id: novel.id, title: novel.title }, { status: 201 });
}
