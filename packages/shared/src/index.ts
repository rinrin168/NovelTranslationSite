import { z } from "zod";

/** One numbered paragraph, original or translated. */
export const Para = z.object({ id: z.number().int().nonnegative(), text: z.string() });
export type Para = z.infer<typeof Para>;

/** An English paragraph as stored in translations.paragraphs. */
export const TranslatedPara = Para.extend({ edited: z.boolean().default(false) });
export type TranslatedPara = z.infer<typeof TranslatedPara>;

export const TRANSLATION_STATUSES = [
  "queued",
  "fetching",
  "translating",
  "checking",
  "done",
  "needs_text",
  "failed",
] as const;
export type TranslationStatus = (typeof TRANSLATION_STATUSES)[number];

export const QUALITIES = ["standard", "high"] as const;
export const Quality = z.enum(QUALITIES);
export type Quality = z.infer<typeof Quality>;

export const TERM_KINDS = ["character", "title", "term"] as const;
export const GENDERS = ["male", "female", "other", "unknown"] as const;

/** Error codes shared by the worker and the website. See the design's Build reference. */
export const ERROR_CODES = [
  "invalid_url",
  "site_blocked",
  "unreadable_page",
  "too_long",
  "daily_limit",
  "provider_error",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Limits from the design's Settings table. */
export const LIMITS = {
  maxChapterChars: 30_000,
  partChars: 2_500,
  attemptsPerPart: 3,
  pollMs: 2_000,
} as const;

/** The name of the pg-boss queue that the website sends to and the worker takes from. */
export const TRANSLATE_QUEUE = "translate";
export type TranslateJob = { translationId: string };
/** The worker registers under this name so the website can tell whether it is running. */
export const WORKER_INSTANCE = "translator-worker";

// ---- Request bodies ----------------------------------------------------------

const uuid = z.uuid();

export const CreateNovelBody = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200),
  originalTitle: z.string().trim().max(200).optional().or(z.literal("")),
  styleNotes: z.string().trim().max(2000).optional().or(z.literal("")),
  description: z.string().trim().max(4000).optional().or(z.literal("")),
});
export type CreateNovelBody = z.infer<typeof CreateNovelBody>;

export const UpdateNovelBody = CreateNovelBody.partial();
export type UpdateNovelBody = z.infer<typeof UpdateNovelBody>;

/**
 * Add a chapter. Version 1 phase 2 takes pasted text only: either `text` (one block,
 * title on the first line) or `title` + `paragraphs` (as the browser extension will send).
 */
export const CreateChapterBody = z
  .object({
    novelId: uuid,
    quality: Quality.default("standard"),
    text: z.string().optional(),
    title: z.string().trim().max(500).optional(),
    paragraphs: z.array(z.string()).optional(),
    url: z.url().optional(),
  })
  .refine((b) => b.text !== undefined || b.paragraphs !== undefined, {
    message: "Paste the chapter text.",
    path: ["text"],
  });
export type CreateChapterBody = z.infer<typeof CreateChapterBody>;

// ---- Text helpers ------------------------------------------------------------

const HAN = /\p{Script=Han}/gu;

/** Share of non-space characters that are Chinese, from 0 to 1. */
export function chineseShare(text: string): number {
  const chars = text.replace(/\s/g, "");
  if (chars.length === 0) return 0;
  return (chars.match(HAN)?.length ?? 0) / chars.length;
}

/**
 * Turn pasted text into a title and numbered paragraphs. The first line is the title
 * when it is short, as the Add page asks ("Put the chapter title on the first line").
 */
export function parsePastedChapter(
  text: string,
  explicitTitle?: string,
): { title: string | null; paragraphs: Para[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s　]+|[\s　]+$/g, ""))
    .filter(Boolean);
  let title: string | null = explicitTitle?.trim() || null;
  if (!title && lines.length > 1 && lines[0].length <= 60) {
    title = lines.shift()!;
  }
  return { title, paragraphs: lines.map((t, i) => ({ id: i + 1, text: t })) };
}

/** Same paragraph list from an array of strings (the extension's format). */
export function numberParagraphs(list: string[]): Para[] {
  return list
    .map((t) => t.replace(/^[\s　]+|[\s　]+$/g, ""))
    .filter(Boolean)
    .map((t, i) => ({ id: i + 1, text: t }));
}

/**
 * Google's free limits reset at midnight Pacific time. Returns the start of the current
 * Pacific day and the next reset, as Date objects.
 */
export function pacificDay(now = new Date()): { start: Date; reset: Date } {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const sinceMidnightMs =
    (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000 +
    now.getMilliseconds();
  const start = new Date(now.getTime() - sinceMidnightMs);
  // A day is 23 or 25 hours on clock-change days; find the next Pacific midnight exactly.
  let reset = new Date(start.getTime() + 24 * 3600 * 1000);
  const hourAt = (d: Date) =>
    Number(Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value])).hour);
  const h = hourAt(reset);
  if (h === 23) reset = new Date(reset.getTime() + 3600 * 1000);
  else if (h === 1) reset = new Date(reset.getTime() - 3600 * 1000);
  return { start, reset };
}

/** A change to one glossary term, from Edit names or the Lore wiki. */
export const UpdateTermBody = z
  .object({
    termId: z.uuid(),
    englishTerm: z.string().trim().min(1, "Enter a name.").max(80).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((b) => b.englishTerm !== undefined || b.notes !== undefined, "Nothing to change.");

export const CharacterBody = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(80),
  background: z.string().trim().max(2000).optional(),
});
