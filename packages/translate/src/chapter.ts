// Translates one chapter part by part, saving after every part so a restart resumes
// from the first unsaved part. Storage and the AI provider are passed in, so this file
// has no database or network code of its own and can be tested with fakes.
import type { GlossaryEntry } from "./checks.ts";
import { checkPart, entriesInPart } from "./checks.ts";
import { BadReplyError, CheckError, StopError } from "./errors.ts";
import type { Provider } from "./gemini.ts";
import { Reply, systemPrompt, userPrompt, type NewTerm } from "./prompt.ts";
import { splitParts, type Para } from "./split.ts";

/** The title travels as paragraph 0 so it is translated with the first part. */
export const TITLE_ID = 0;

export function chapterUnits(rawTitle: string | null, raw: Para[]): Para[] {
  return rawTitle ? [{ id: TITLE_ID, text: rawTitle }, ...raw] : raw;
}

/** Progress for the status label: "Translating 3 of 5". */
export function chapterProgress(
  rawTitle: string | null,
  raw: Para[],
  translated: { id: number }[],
  translatedTitle: string | null,
  maxChars = 2500,
) {
  const parts = splitParts(chapterUnits(rawTitle, raw), maxChars);
  const have = new Set(translated.map((p) => p.id));
  if (translatedTitle) have.add(TITLE_ID);
  const done = parts.filter((part) => part.every((p) => have.has(p.id))).length;
  return { done, total: parts.length };
}

export type PartResult = { paragraphs: Para[]; newTerms: NewTerm[]; warnings: string[]; model: string };

export type SavedPart = {
  /** Index of the part just finished, from 0. */
  index: number;
  total: number;
  /** English paragraphs of this part (title excluded). */
  paragraphs: Para[];
  /** English title, when this part carried it. */
  title?: string;
  warnings: string[];
  newTerms: NewTerm[];
  model: string;
};

export type ChapterInput = {
  sourceLang?: "zh" | "ja" | "ko";
  rawTitle: string | null;
  raw: Para[];
  /** English paragraphs already saved by an earlier run. */
  done: Para[];
  doneTitle: string | null;
  styleNotes?: string | null;
  /** Earlier translations the reader rejected, passed on to the AI so it does better. */
  rejected?: { id: number; text: string }[];
  /** Read again before every part, so names found in part 1 are used in part 2. */
  loadGlossary: () => Promise<GlossaryEntry[]>;
  models: { primary: string; backup?: string | null };
  provider: Provider;
  savePart: (part: SavedPart) => Promise<void>;
  onPartStart?: (index: number, total: number) => Promise<void> | void;
  log?: (message: string) => void;
  maxChars?: number;
  signal?: AbortSignal;
};

/** Translate the parts that are not saved yet. Throws StopError when the chapter must stop. */
export async function translateChapter(input: ChapterInput): Promise<void> {
  const log = input.log ?? (() => {});
  const units = chapterUnits(input.rawTitle, input.raw);
  const parts = splitParts(units, input.maxChars ?? 2500);
  const done: Para[] = [...input.done];
  const finished = new Set(done.map((p) => p.id));
  if (input.doneTitle) finished.add(TITLE_ID);

  for (let i = 0; i < parts.length; i++) {
    if (parts[i].every((p) => finished.has(p.id))) continue;
    input.signal?.throwIfAborted();
    await input.onPartStart?.(i, parts.length);
    log(`Part ${i + 1} of ${parts.length}`);
    const glossary = await input.loadGlossary();
    const previous = done.filter((p) => p.id !== TITLE_ID).slice(-3).map((p) => p.text);
    const result = await translatePart(parts[i], previous, glossary, input, log);

    const title = result.paragraphs.find((p) => p.id === TITLE_ID)?.text;
    const body = result.paragraphs.filter((p) => p.id !== TITLE_ID);
    await input.savePart({
      index: i,
      total: parts.length,
      paragraphs: body,
      title,
      warnings: result.warnings,
      newTerms: usableTerms(result.newTerms, glossary),
      model: result.model,
    });
    for (const p of result.paragraphs) finished.add(p.id);
    done.push(...body);
  }
}

function usableTerms(terms: NewTerm[], glossary: GlossaryEntry[]): NewTerm[] {
  const known = new Set(glossary.map((g) => g.source));
  const out = new Map<string, NewTerm>();
  for (const t of terms) {
    const source = t.source.trim();
    const english = t.english.trim();
    if (!source || !english || known.has(source) || out.has(source)) continue;
    if (/\p{Script=Han}/u.test(english)) continue;
    out.set(source, { ...t, source, english });
  }
  return [...out.values()];
}

async function translateOnce(
  source: Para[],
  previous: string[],
  glossary: GlossaryEntry[],
  model: string,
  input: ChapterInput,
): Promise<PartResult> {
  const { json, model: answeredBy } = await input.provider.complete({
    model,
    system: systemPrompt(input.sourceLang ?? "zh"),
    user: userPrompt({
      styleNotes: input.styleNotes,
      glossary: entriesInPart(source, glossary),
      previousEnglish: previous,
      paragraphs: source,
      rejected: input.rejected?.filter((r) => source.some((p) => p.id === r.id)),
    }),
    signal: input.signal,
  });
  const parsed = Reply.safeParse(json);
  if (!parsed.success) throw new BadReplyError("reply did not match the expected format");
  const { problems, warnings } = checkPart(source, parsed.data.paragraphs, glossary);
  if (problems.length > 0) throw new CheckError(problems);
  const paragraphs = [...parsed.data.paragraphs].sort((a, b) => a.id - b.id);
  return { paragraphs, newTerms: parsed.data.new_terms, warnings, model: answeredBy ?? model };
}

/**
 * At most three attempts per part, from the design's Checks table:
 *  1-2. the primary model on the whole part. A result with only warnings is retried once.
 *  3.   missing or repeated paragraphs: the two halves separately.
 *       broken or refused reply: the backup model.
 */
export async function translatePart(
  source: Para[],
  previous: string[],
  glossary: GlossaryEntry[],
  input: ChapterInput,
  log: (m: string) => void = () => {},
): Promise<PartResult> {
  const { primary, backup } = input.models;
  let best: PartResult | null = null;
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const result = await translateOnce(source, previous, glossary, primary, input);
      if (result.warnings.length === 0) return result;
      if (!best || result.warnings.length < best.warnings.length) best = result;
      log(`Attempt ${attempt} has warnings: ${result.warnings.join("; ")}`);
    } catch (e) {
      if (e instanceof StopError || input.signal?.aborted) throw e;
      lastError = e;
      log(`Attempt ${attempt} failed: ${(e as Error).message}`);
    }
  }
  if (best) return best;

  try {
    if (lastError instanceof CheckError && source.length >= 2) {
      log("Trying in two halves.");
      const middle = Math.ceil(source.length / 2);
      const a = await translateOnce(source.slice(0, middle), previous, glossary, primary, input);
      const context = a.paragraphs.filter((p) => p.id !== TITLE_ID).slice(-3).map((p) => p.text);
      const b = await translateOnce(source.slice(middle), context, glossary, primary, input);
      return {
        paragraphs: [...a.paragraphs, ...b.paragraphs],
        newTerms: [...a.newTerms, ...b.newTerms],
        warnings: [...a.warnings, ...b.warnings],
        model: primary,
      };
    }
    const model = backup && backup !== primary ? backup : primary;
    log(`Trying ${model}.`);
    return await translateOnce(source, previous, glossary, model, input);
  } catch (e) {
    if (e instanceof StopError) throw e;
    throw new StopError(`This part failed three times: ${(e as Error).message}`);
  }
}
