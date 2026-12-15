import { createBatch, getNovel, updateBatch } from "@nt/db";
import { CreateBatchBody } from "@nt/shared";
import { fail, readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db, queueBatch } from "@/lib/server";

/** Add many chapters from links. Returns at once; the worker fetches and queues them. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  // Requiring this type stops other websites from making this computer fetch pages.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail(415, "Send JSON.");
  const body = await readBody(request, CreateBatchBody);
  if ("response" in body) return body.response;
  if (!(await getNovel(db(), body.data.novelId))) return fail(404, "Choose a novel.", "novelId");

  const batch = await createBatch(db(), body.data);
  try {
    await queueBatch(batch.id);
  } catch (e) {
    console.error("Could not queue the batch:", (e as Error).message);
    await updateBatch(db(), batch.id, { status: "failed", message: "The worker could not be reached." });
    return fail(503, "The chapters couldn't be queued. Start the worker and try again.");
  }
  return Response.json({ batchId: batch.id }, { status: 202 });
}
