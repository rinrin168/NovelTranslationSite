import { listNovels } from "@nt/db";
import { denyUnlessExtension } from "@/lib/extension-auth";
import { db } from "@/lib/server";

/** The novels the extension can add chapters to. */
export async function GET(request: Request) {
  const denied = denyUnlessExtension(request);
  if (denied) return denied;
  const novels = await listNovels(db());
  return Response.json(novels.map((n) => ({ id: n.id, title: n.title })), { headers: { "Cache-Control": "no-store" } });
}
