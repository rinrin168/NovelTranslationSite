import { deleteCharacter, updateCharacter } from "@nt/db";
import { CharacterBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

export async function PATCH(request: Request, ctx: RouteContext<"/api/characters/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Character not found.");
  const body = await readBody(request, CharacterBody);
  if ("response" in body) return body.response;
  return (await updateCharacter(db(), id, body.data)) ? Response.json({ id }) : fail(404, "Character not found.");
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/characters/[id]">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await deleteCharacter(db(), id))) return fail(404, "Character not found.");
  return new Response(null, { status: 204 });
}
