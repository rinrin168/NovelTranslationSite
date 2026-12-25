import { listVocab } from "@nt/db";
import { db } from "@/lib/server";
import { WordsView, type WordView } from "./words-view";
import { PageMotion } from "@/components/page-motion";
import { PageTitle } from "@/components/page-title";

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
    <PageMotion>
    <main className="page page-words">
      <PageTitle kicker="Your own dictionary" title="Your words" />
      <WordsView initial={words} />
    </main>
    </PageMotion>
  );
}
