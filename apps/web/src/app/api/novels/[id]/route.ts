import { deleteNovel, updateNovel } from "@nt/db";
import { UpdateNovelBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

export async function PATCH(request: Request, ctx: RouteContext<"/api/novels/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Novel not found.");
  const body = await readBody(request, UpdateNovelBody);
  if ("response" in body) return body.response;
  const novel = await updateNovel(db(), id, body.data);
  return novel ? Response.json({ id: novel.id, title: novel.title }) : fail(404, "Novel not found.");
}

/** Delete a novel and everything in it. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/novels/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await deleteNovel(db(), id))) return fail(404, "Novel not found.");
  return new Response(null, { status: 204 });
}
