import "server-only";
import { fail } from "@/lib/api";

const MAX_BYTES = 500_000;

/** An uploaded picture: a small JPEG sent as the whole request body. */
export async function readJpeg(request: Request): Promise<{ base64: string } | { response: Response }> {
  // Requiring this type also stops other websites from sending uploads here.
  if (request.headers.get("content-type") !== "image/jpeg") return { response: fail(415, "The picture must be a JPEG.") };
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > MAX_BYTES) return { response: fail(413, "That picture is too large.") };
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    return { response: fail(400, "That isn't a picture we can read.") };
  }
  return { base64: bytes.toString("base64") };
}
