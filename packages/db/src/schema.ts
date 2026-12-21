// Drizzle mirror of sql/0001_schema.sql. The SQL file is the source of truth for the
// database; this file gives typed queries. Keep the two in step.
import {
  bigint,
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { Para, TermKind, TranslatedPara, TranslationStatus, Quality } from "@nt/shared";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const settings = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  reader: jsonb("reader").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const novels = pgTable("novels", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  originalTitle: text("original_title"),
  sourceLang: text("source_lang").$type<"zh" | "ja" | "ko">().notNull(),
  sourceHost: text("source_host"),
  // Imported in English: read as it is, with nothing to translate.
  asIs: boolean("as_is").notNull().default(false),
  styleNotes: text("style_notes"),
  lastReadChapterId: uuid("last_read_chapter_id"),
  description: text("description"),
  coverUpdatedAt: timestamp("cover_updated_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const novelCovers = pgTable("novel_covers", {
  novelId: uuid("novel_id").primaryKey(),
  imageBase64: text("image_base64").notNull(),
});

export const chapters = pgTable("chapters", {
  id: uuid("id").primaryKey().defaultRandom(),
  novelId: uuid("novel_id")
    .notNull()
    .references(() => novels.id, { onDelete: "cascade" }),
  // numeric comes back as a string from Postgres.
  position: numeric("position").notNull(),
  sourceUrl: text("source_url"),
  nextUrl: text("next_url"),
  rawTitle: text("raw_title"),
  rawParagraphs: jsonb("raw_paragraphs").$type<Para[]>().notNull().default([]),
  rawHash: text("raw_hash"),
  scrollPercent: real("scroll_percent").notNull().default(0),
  createdAt: createdAt(),
});

export type Warning = { part?: number; message: string };

export const translations = pgTable("translations", {
  id: uuid("id").primaryKey().defaultRandom(),
  chapterId: uuid("chapter_id")
    .notNull()
    .references(() => chapters.id, { onDelete: "cascade" }),
  version: integer("version").notNull().default(1),
  status: text("status").$type<TranslationStatus>().notNull().default("queued"),
  quality: text("quality").$type<Quality>().notNull().default("standard"),
  model: text("model"),
  title: text("title"),
  paragraphs: jsonb("paragraphs").$type<TranslatedPara[]>().notNull().default([]),
  warnings: jsonb("warnings").$type<Warning[]>().notNull().default([]),
  errorCode: text("error_code"),
  // Paragraph numbers the reader marked as translated badly.
  flagged: jsonb("flagged").$type<number[]>().notNull().default([]),
  retry: jsonb("retry").$type<{ id: number; text: string }[]>().notNull().default([]),
  createdAt: createdAt(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const glossaryTerms = pgTable("glossary_terms", {
  id: uuid("id").primaryKey().defaultRandom(),
  novelId: uuid("novel_id")
    .notNull()
    .references(() => novels.id, { onDelete: "cascade" }),
  sourceTerm: text("source_term").notNull(),
  englishTerm: text("english_term").notNull(),
  kind: text("kind").$type<TermKind>().notNull(),
  gender: text("gender").$type<"male" | "female" | "other" | "unknown">(),
  notes: text("notes"),
  confirmed: boolean("confirmed").notNull().default(false),
  // The chapter position where this first appeared; empty for names added by hand.
  firstPosition: numeric("first_position"),
});

export const loreHistory = pgTable(
  "lore_history",
  {
    termId: uuid("term_id")
      .notNull()
      .references(() => glossaryTerms.id, { onDelete: "cascade" }),
    position: numeric("position").notNull(),
    notes: text("notes").notNull(),
  },
  (t) => [primaryKey({ columns: [t.termId, t.position] })],
);

export const readingLog = pgTable(
  "reading_log",
  {
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    words: integer("words").notNull(),
  },
  (t) => [primaryKey({ columns: [t.chapterId, t.day] })],
);

export const batches = pgTable("batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  novelId: uuid("novel_id")
    .notNull()
    .references(() => novels.id, { onDelete: "cascade" }),
  quality: text("quality").$type<Quality>().notNull().default("standard"),
  status: text("status").$type<"queued" | "running" | "done" | "failed">().notNull().default("queued"),
  urls: jsonb("urls").$type<string[]>().notNull().default([]),
  startUrl: text("start_url"),
  total: integer("total").notNull(),
  added: integer("added").notNull().default(0),
  message: text("message"),
  createdAt: createdAt(),
});
export type Batch = typeof batches.$inferSelect;

export const vocab = pgTable("vocab", {
  id: uuid("id").primaryKey().defaultRandom(),
  word: text("word").notNull().unique(),
  pinyin: text("pinyin").notNull().default(""),
  meaning: text("meaning").notNull().default(""),
  exampleZh: text("example_zh"),
  exampleEn: text("example_en"),
  novelId: uuid("novel_id").references(() => novels.id, { onDelete: "set null" }),
  chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull().defaultNow(),
  reps: integer("reps").notNull().default(0),
  ease: real("ease").notNull().default(2.5),
  intervalDays: real("interval_days").notNull().default(0),
});
export type VocabWord = typeof vocab.$inferSelect;

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    paragraphId: integer("paragraph_id").notNull(),
    excerpt: text("excerpt").notNull(),
    note: text("note").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [unique("bookmarks_chapter_paragraph").on(t.chapterId, t.paragraphId)],
);

export const usageEvents = pgTable("usage_events", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  translationId: uuid("translation_id").references(() => translations.id, {
    onDelete: "set null",
  }),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  cachedTokens: integer("cached_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull(),
  costUsd: numeric("cost_usd", { precision: 10, scale: 6 }).notNull(),
  createdAt: createdAt(),
});

export type Novel = typeof novels.$inferSelect;
export type Chapter = typeof chapters.$inferSelect;
export type Translation = typeof translations.$inferSelect;
export type GlossaryTerm = typeof glossaryTerms.$inferSelect;

export const characters = pgTable("characters", {
  id: uuid("id").primaryKey().defaultRandom(),
  novelId: uuid("novel_id")
    .notNull()
    .references(() => novels.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  background: text("background"),
  imageBase64: text("image_base64"),
  imageUpdatedAt: timestamp("image_updated_at", { withTimezone: true }),
  createdAt: createdAt(),
});
