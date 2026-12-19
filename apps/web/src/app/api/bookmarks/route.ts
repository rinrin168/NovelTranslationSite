import { addBookmark } from "@nt/db";
import { AddBookmarkBody } from "@nt/shared";
import { fail, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Bookmark a paragraph. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const body = await readBody(request, AddBookmarkBody);
  if ("response" in body) return body.response;
  const row = await addBookmark(db(), body.data);
  if (!row) return fail(404, "Chapter not found.");
  return Response.json(row, { status: 201 });
}
