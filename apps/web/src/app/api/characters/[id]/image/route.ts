import { getCharacterImage, setCharacterImage } from "@nt/db";
import { fail, isUuid } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { readJpeg } from "@/lib/jpeg";
import { db } from "@/lib/server";

type Ctx = RouteContext<"/api/characters/[id]/image">;

export async function GET(_request: Request, ctx: Ctx) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  const image = isUuid(id) ? await getCharacterImage(db(), id) : null;
  if (!image) return fail(404, "No picture.");
  // The page adds ?v=<time saved>, so a new picture gets a new address.
  return new Response(Buffer.from(image, "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}

/** The body is the JPEG itself. */
export async function PUT(request: Request, ctx: Ctx) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "Character not found.");
  const picture = await readJpeg(request);
  if ("response" in picture) return picture.response;
  if (!(await setCharacterImage(db(), id, picture.base64))) return fail(404, "Character not found.");
  return new Response(null, { status: 204 });
}
