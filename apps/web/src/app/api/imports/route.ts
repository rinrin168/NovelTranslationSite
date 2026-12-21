import { createNovel } from "@nt/db";
import { ImportNovelBody } from "@nt/shared";
import { readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** First step of an import: the novel the chapters will go into. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const body = await readBody(request, ImportNovelBody);
  if ("response" in body) return body.response;
  const novel = await createNovel(db(), body.data);
  return Response.json({ id: novel.id }, { status: 201 });
}
