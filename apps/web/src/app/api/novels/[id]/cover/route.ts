import { getCover, getNovel, setCover } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

const MAX_BYTES = 500_000;
type Ctx = RouteContext<"/api/novels/[id]/cover">;

async function novelId(ctx: Ctx) {
  const { id } = await ctx.params;
  return isUuid(id) && (await getNovel(db(), id)) ? id : null;
}

export async function GET(_request: Request, ctx: Ctx) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const id = await novelId(ctx);
  const image = id ? await getCover(db(), id) : null;
  if (!image) return fail(404, "No cover.");
  // The page adds ?v=<time saved>, so a new picture gets a new address.
  return new Response(Buffer.from(image, "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}

/** The body is the JPEG itself. */
export async function PUT(request: Request, ctx: Ctx) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const id = await novelId(ctx);
  if (!id) return fail(404, "Novel not found.");
  // Requiring this type also stops other websites from sending uploads here.
  if (request.headers.get("content-type") !== "image/jpeg") return fail(415, "The cover must be a JPEG.", "cover");
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return fail(413, "That picture is too large.", "cover");
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return fail(400, "That isn't a picture we can read.", "cover");
  await setCover(db(), id, bytes.toString("base64"));
  return new Response(null, { status: 204 });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const id = await novelId(ctx);
  if (!id) return fail(404, "Novel not found.");
  await setCover(db(), id, null);
  return new Response(null, { status: 204 });
}
