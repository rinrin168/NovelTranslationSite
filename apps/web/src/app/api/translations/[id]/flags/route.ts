import { flagParagraph } from "@nt/db";
import { FlagBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Mark a paragraph as translated badly, or take the mark off. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/translations/[id]/flags">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Translation not found.");
  const body = await readBody(request, FlagBody);
  if ("response" in body) return body.response;
  if (!(await flagParagraph(db(), id, body.data.paragraphId, body.data.flagged))) {
    return fail(409, "This paragraph can't be marked right now.");
  }
  return new Response(null, { status: 204 });
}
