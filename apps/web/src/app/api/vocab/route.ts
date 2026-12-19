import { addVocab } from "@nt/db";
import { AddVocabBody } from "@nt/shared";
import { readBody } from "@/lib/api";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

/** Save a word to study. */
export async function POST(request: Request) {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const body = await readBody(request, AddVocabBody);
  if ("response" in body) return body.response;
  const { word, existing } = await addVocab(db(), body.data);
  return Response.json({ id: word.id, existing }, { status: existing ? 200 : 201 });
}
