import { reviewVocab } from "@nt/db";
import { ReviewBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** How well you knew a word: schedules when it comes back. */
export async function POST(request: Request, ctx: RouteContext<"/api/vocab/[id]/review">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Word not found.");
  const body = await readBody(request, ReviewBody);
  if ("response" in body) return body.response;
  if (!(await reviewVocab(db(), id, body.data.grade))) return fail(404, "Word not found.");
  return new Response(null, { status: 204 });
}
