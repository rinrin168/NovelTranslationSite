import "server-only";
import { timingSafeEqual } from "node:crypto";
import { fail } from "@/lib/api";

/**
 * For the browser extension, which cannot carry the sign-in cookie: it sends a secret from the .env file
 * (EXTENSION_TOKEN) instead. Null when the token is right, or the response to return.
 */
export function denyUnlessExtension(request: Request): Response | null {
  const secret = process.env.EXTENSION_TOKEN?.trim();
  if (!secret || secret.length < 24) {
    return fail(503, "The extension isn't set up. Add a long EXTENSION_TOKEN to the app's .env.local file.");
  }
  const sent = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return fail(401, "The extension token is wrong.");
  return null;
}
