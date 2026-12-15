// Adds what a finished chapter teaches to the novel's lore wiki. Used right after a chapter is
// translated, and by `pnpm lore` for chapters translated before the wiki grew by itself.
import { applyLore, loreContext, type Database } from "@nt/db";
import { extractLore, type Provider } from "@nt/translate";

export async function updateWiki(input: {
  db: Database;
  provider: Provider;
  model: string;
  novel: { id: string; sourceLang: "zh" | "ja" | "ko" };
  rawTitle: string | null;
  raw: string[];
  title: string | null;
  english: string[];
  /** The chapter's place in the novel, so the wiki can hide it from readers who have not got there. */
  position?: number;
  signal?: AbortSignal;
}) {
  const source = [input.rawTitle, ...input.raw].filter((t): t is string => Boolean(t));
  const english = [input.title, ...input.english].filter((t): t is string => Boolean(t));
  const found = await extractLore({
    provider: input.provider,
    model: input.model,
    sourceLang: input.novel.sourceLang,
    title: input.title,
    source,
    english,
    known: await loreContext(input.db, input.novel.id, source.join("\n")),
    signal: input.signal,
  });
  return applyLore(input.db, input.novel.id, found, input.position);
}
