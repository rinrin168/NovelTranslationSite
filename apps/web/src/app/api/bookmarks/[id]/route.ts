import { deleteBookmark, setBookmarkNote } from "@nt/db";
import { BookmarkNoteBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Change the note on a bookmark. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/bookmarks/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Bookmark not found.");
  const body = await readBody(request, BookmarkNoteBody);
  if ("response" in body) return body.response;
  if (!(await setBookmarkNote(db(), id, body.data.note))) return fail(404, "Bookmark not found.");
  return new Response(null, { status: 204 });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/bookmarks/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await deleteBookmark(db(), id))) return fail(404, "Bookmark not found.");
  return new Response(null, { status: 204 });
}
