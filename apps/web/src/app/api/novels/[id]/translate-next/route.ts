import { startNextTranslations } from "@nt/db";
import { TranslateNextBody } from "@nt/shared";
import { fail, isUuid, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueTranslation } from "@/lib/server";

/** Translate the next chapters of a novel that have not been translated yet. */
export async function POST(request: Request, ctx: RouteContext<"/api/novels/[id]/translate-next">) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Novel not found.");
  const body = await readBody(request, TranslateNextBody);
  if ("response" in body) return body.response;
  const ids = await startNextTranslations(db(), id, body.data.count);
  await Promise.all(ids.map((t) => queueTranslation(t).catch((e) => console.error("Could not queue:", e.message))));
  return Response.json({ queued: ids.length }, { status: 202 });
}
