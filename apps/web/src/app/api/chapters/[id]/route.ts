import { deleteChapter } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Delete one chapter with its translations and bookmarks. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/chapters/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await deleteChapter(db(), id))) return fail(404, "Chapter not found.");
  return new Response(null, { status: 204 });
}
