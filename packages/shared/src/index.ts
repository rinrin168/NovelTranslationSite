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

import { TERM_KINDS } from "./kinds.ts";
export * from "./kinds.ts";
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

export const BATCH_QUEUE = "batch";
export type BatchJob = { batchId: string };
export const MAX_BATCH = 50;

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

/** A public web page. z.url() alone would also accept "javascript:" addresses. */
export const webUrl = z.url({ protocol: /^https?$/, message: "That doesn't look like a web address." }).max(2000);

export const FetchBody = z.object({ novelId: uuid, url: webUrl });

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
    url: webUrl.optional(),
    nextUrl: webUrl.optional(),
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

const CHAPTER_MARK = /第\s*[0-9０-９一二三四五六七八九十百千零〇两]+\s*[章节節回话話]|\bchapter\s*\d+/i;

/**
 * A chapter title without the novel's name in front: "King of Avatars Chapter 3: Li Luo ..." becomes
 * "Chapter 3: Li Luo ...". Titles that already start with the chapter number are left alone.
 */
export function cleanChapterTitle(title: string | null | undefined): string | null {
  const t = title?.replace(/\s+/g, " ").trim();
  if (!t) return null;
  const at = t.search(CHAPTER_MARK);
  return at > 0 ? t.slice(at) : t;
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

const termName = (message: string) => z.string().trim().min(1, message).max(80);
const termFields = {
  englishTerm: termName("Enter the English."),
  kind: z.enum(TERM_KINDS),
  gender: z.enum(GENDERS).nullable(),
  notes: z.string().trim().max(1000),
};

/** A change to one glossary term, from the glossary, Edit names or the Lore wiki. */
export const UpdateTermBody = z
  .object({ termId: z.uuid(), confirmed: z.boolean(), ...termFields })
  .partial()
  .required({ termId: true })
  .refine((b) => Object.keys(b).length > 1, "Nothing to change.");

export const CreateTermBody = z.object({ sourceTerm: termName("Enter the Chinese."), ...termFields });

export const ImportGlossaryBody = z.object({ csv: z.string().max(500_000, "That file is too large for a glossary.") });

export const ProgressBody = z.object({ percent: z.number().min(0).max(100) });

/** Add many chapters from links: a list of links, or one link and how many chapters to follow from it. */
export const CreateBatchBody = z
  .object({
    novelId: uuid,
    quality: Quality.default("standard"),
    urls: z.array(webUrl).min(1).max(MAX_BATCH).optional(),
    startUrl: webUrl.optional(),
    count: z.number().int().min(2).max(MAX_BATCH).optional(),
  })
  .refine((b) => (b.urls ? !b.startUrl : Boolean(b.startUrl && b.count)), {
    message: "Give a list of links, or a start link and how many chapters.",
    path: ["urls"],
  });

export const AddVocabBody = z.object({
  word: z.string().trim().min(1).max(30),
  pinyin: z.string().trim().max(200).default(""),
  meaning: z.string().trim().max(600).default(""),
  exampleZh: z.string().trim().max(500).optional(),
  exampleEn: z.string().trim().max(800).optional(),
  novelId: uuid.optional(),
  chapterId: uuid.optional(),
});

export const MAX_IMPORT_CHAPTERS_PER_REQUEST = 50;

export const ImportNovelBody = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(200),
  originalTitle: z.string().trim().max(200).optional(),
  /** An English book, read as it is. */
  asIs: z.boolean(),
});

export const ImportChaptersBody = z.object({
  chapters: z
    .array(
      z.object({
        title: z.string().trim().max(500),
        paragraphs: z.array(z.string().max(60_000)).min(1).max(20_000),
      }),
    )
    .min(1)
    .max(MAX_IMPORT_CHAPTERS_PER_REQUEST),
  /** How many of these chapters to queue for translation now. */
  translateFirst: z.number().int().min(0).max(MAX_IMPORT_CHAPTERS_PER_REQUEST),
});

export const TranslateNextBody = z.object({ count: z.number().int().min(1).max(100) });

export const AddBookmarkBody = z.object({
  chapterId: uuid,
  paragraphId: z.number().int().min(0).max(100000),
  excerpt: z.string().trim().min(1).max(600),
});

export const BookmarkNoteBody = z.object({ note: z.string().trim().max(1000) });

export const ReviewBody = z.object({ grade: z.enum(["again", "good", "easy"]) });

export const FlagBody = z.object({ paragraphId: z.number().int().positive(), flagged: z.boolean() });

export const EditParagraphBody = z.object({
  paragraphId: z.number().int().positive(),
  text: z.string().trim().min(1, "A paragraph can't be empty.").max(5000),
});

export const CharacterBody = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(80),
  background: z.string().trim().max(2000).optional(),
});

export * from "./align.ts";
export * from "./book.ts";
export * from "./pinyin-tones.ts";
export * from "./glossary-csv.ts";
