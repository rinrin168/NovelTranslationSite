import { logReading, setScroll } from "@nt/db";
import { ProgressBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Save how far down a chapter you are. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/chapters/[id]/progress">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Chapter not found.");
  const body = await readBody(request, ProgressBody);
  if ("response" in body) return body.response;
  if (!(await setScroll(db(), id, body.data.percent))) return fail(404, "Chapter not found.");
  // Reaching the end counts as having read the chapter.
  if (body.data.percent >= 90) await logReading(db(), id).catch((e) => console.error("Could not log reading:", e.message));
  return new Response(null, { status: 204 });
}
