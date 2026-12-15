import { getNovel, importTerms } from "@nt/db";
import { ImportGlossaryBody, parseGlossaryCsv } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Add or replace terms from a CSV file. What you import counts as confirmed. */
export async function POST(request: Request, ctx: RouteContext<"/api/novels/[id]/glossary/import">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id) || !(await getNovel(db(), id))) return fail(404, "Novel not found.");
  const body = await readBody(request, ImportGlossaryBody);
  if ("response" in body) return body.response;
  const { terms, skipped } = parseGlossaryCsv(body.data.csv);
  if (terms.length === 0) return fail(400, "No terms found. The columns are type, raw_term, translated_term, gender.");
  await importTerms(db(), id, terms);
  return Response.json({ imported: terms.length, skipped });
}
