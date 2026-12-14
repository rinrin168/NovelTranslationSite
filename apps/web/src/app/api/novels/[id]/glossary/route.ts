import { getNovel, listGlossary, updateGlossaryTerm } from "@nt/db";
import { UpdateTermBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";
import { termView } from "@/lib/views";

/** The names and terms collected while translating this novel. */
export async function GET(_request: Request, ctx: RouteContext<"/api/novels/[id]/glossary">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await getNovel(db(), id))) return fail(404, "Novel not found.");
  return Response.json((await listGlossary(db(), id)).map(termView));
}

/** Change one term's English name or its description. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/novels/[id]/glossary">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Novel not found.");
  const body = await readBody(request, UpdateTermBody);
  if ("response" in body) return body.response;
  const { termId, ...changes } = body.data;
  const term = await updateGlossaryTerm(db(), id, termId, changes);
  return term ? Response.json(termView(term)) : fail(404, "Name not found.");
}
