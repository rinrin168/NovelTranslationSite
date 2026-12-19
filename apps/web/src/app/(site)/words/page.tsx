import { listVocab } from "@nt/db";
import { db } from "@/lib/server";
import { WordsView, type WordView } from "./words-view";

/** Words you saved while reading, at /words. Main action: Review. */
export default async function WordsPage() {
  const rows = await listVocab(db());
  const words: WordView[] = rows.map((w) => ({
    id: w.id,
    word: w.word,
    pinyin: w.pinyin,
    meaning: w.meaning,
    exampleZh: w.exampleZh,
    exampleEn: w.exampleEn,
    dueAt: w.dueAt.toISOString(),
    reps: w.reps,
  }));
  return (
    <main className="page">
      <h1>Your words</h1>
      <WordsView initial={words} />
    </main>
  );
}
