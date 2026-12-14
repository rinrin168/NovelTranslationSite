// Drizzle mirror of sql/0001_schema.sql. The SQL file is the source of truth for the
// database; this file gives typed queries. Keep the two in step.
import {
  bigint,
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { Para, TranslatedPara, TranslationStatus, Quality } from "@nt/shared";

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
  kind: text("kind").$type<"character" | "title" | "term">().notNull(),
  gender: text("gender").$type<"male" | "female" | "other" | "unknown">(),
  notes: text("notes"),
  confirmed: boolean("confirmed").notNull().default(false),
});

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
