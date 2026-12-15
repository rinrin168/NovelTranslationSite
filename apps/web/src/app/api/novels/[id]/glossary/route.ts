import { createTerm, getNovel, listGlossary, listLoreHistory, updateGlossaryTerm } from "@nt/db";
import { CreateTermBody, UpdateTermBody } from "@nt/shared";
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
  const [terms, history] = await Promise.all([listGlossary(db(), id), listLoreHistory(db(), id)]);
  return Response.json(terms.map((t) => termView(t, history.get(t.id))));
}

export async function POST(request: Request, ctx: RouteContext<"/api/novels/[id]/glossary">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await getNovel(db(), id))) return fail(404, "Novel not found.");
  const body = await readBody(request, CreateTermBody);
  if ("response" in body) return body.response;
  const term = await createTerm(db(), id, body.data);
  return term ? Response.json(termView(term), { status: 201 }) : fail(409, "That Chinese is already in the glossary.", "sourceTerm");
}

/** Change one term. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/novels/[id]/glossary">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Novel not found.");
  const body = await readBody(request, UpdateTermBody);
  if ("response" in body) return body.response;
  const { termId, ...changes } = body.data;
  const term = await updateGlossaryTerm(db(), id, termId, changes);
  const history = term ? (await listLoreHistory(db(), id)).get(term.id) : undefined;
  return term ? Response.json(termView(term, history)) : fail(404, "Name not found.");
}
