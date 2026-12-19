import { vocabWords } from "@nt/db";
import { fail } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { lookup, wordAt } from "@/lib/dictionary";
import { db } from "@/lib/server";

/** What a Chinese word means, and whether it is already saved to study. */
export async function GET(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  // Either a word, or a sentence and the position of the tapped character in it.
  const sentence = params.get("s") ?? "";
  const index = Number(params.get("i"));
  if (sentence && ([...sentence].length > 500 || !Number.isInteger(index) || index < 0 || index >= [...sentence].length)) {
    return fail(400, "Give a sentence and a position in it.");
  }
  const word = sentence ? await wordAt(sentence, index) : (params.get("w")?.trim() ?? "");
  if (!word || [...word].length > 20 || !/\p{Script=Han}/u.test(word)) return fail(400, "Give a Chinese word.");
  const [result, saved] = await Promise.all([lookup(word), vocabWords(db(), [word])]);
  return Response.json({ ...result, word, saved: saved.has(word) }, { headers: { "Cache-Control": "no-store" } });
}
