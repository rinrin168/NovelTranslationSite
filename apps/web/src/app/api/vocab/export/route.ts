import { listVocab } from "@nt/db";
import { denyUnlessOwner } from "@/lib/auth";
import { db } from "@/lib/server";

const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Anki reads tab-separated text; a tab or line break inside a field would split it.
const field = (s: string) => s.replace(/[\t\r\n]+/g, " ");

/** The saved words as a text file Anki can import: the word on the front, the rest on the back. */
export async function GET() {
  const denied = await denyUnlessOwner();
  if (denied) return denied;
  const words = await listVocab(db());
  const lines = words.map((w) => {
    const back = [html(w.pinyin), html(w.meaning), w.exampleZh ? `<i>${html(w.exampleZh)}</i>` : "", w.exampleEn ? html(w.exampleEn) : ""].filter(Boolean).join("<br>");
    return `${field(html(w.word))}\t${field(back)}`;
  });
  const text = ["#separator:tab", "#html:true", ...lines].join("\n") + "\n";
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": 'attachment; filename="words-for-anki.txt"', "Cache-Control": "no-store" },
  });
}
