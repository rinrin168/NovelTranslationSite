import { createCharacter, getNovel } from "@nt/db";
import { CharacterBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

export async function POST(request: Request, ctx: RouteContext<"/api/novels/[id]/characters">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await getNovel(db(), id))) return fail(404, "Novel not found.");
  const body = await readBody(request, CharacterBody);
  if ("response" in body) return body.response;
  const character = await createCharacter(db(), id, body.data);
  return Response.json({ id: character.id }, { status: 201 });
}
