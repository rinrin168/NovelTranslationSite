// Shapes database rows into what the reader shows. Used by the reader page and its polling API.
import type { GlossaryTerm } from "@nt/db";
import "server-only";
import type { Chapter, Translation } from "@nt/db";
import { pacificDay, type TermKind } from "@nt/shared";
import { chapterProgress } from "@nt/translate";
import { workerOnline } from "./server";

export type TranslationView = {
  id: string;
  status: Translation["status"];
  done: number;
  total: number;
  title: string | null;
  paragraphs: { id: number; text: string }[];
  /** Paragraph numbers the reader marked as translated badly. */
  flagged: number[];
  warnings: string[];
  errorCode: string | null;
  /** ISO time the chapter continues, when it waits for the daily reset. */
  resumesAt: string | null;
  /** Work is waiting but the worker is not running: "Your computer isn't translating right now." */
  workerIdle: boolean;
};

const WORKING = new Set(["queued", "fetching", "translating", "checking"]);

export async function translationView(
  chapter: Pick<Chapter, "rawTitle" | "rawParagraphs">,
  t: Translation,
): Promise<TranslationView> {
  const { done, total } = chapterProgress(chapter.rawTitle, chapter.rawParagraphs, t.paragraphs, t.title);
  const waitingForReset = t.status === "queued" && t.errorCode === "daily_limit";
  const workerIdle = WORKING.has(t.status) && !waitingForReset && !(await workerOnline());
  return {
    id: t.id,
    status: t.status,
    done,
    total,
    title: t.title,
    paragraphs: t.paragraphs.map((p) => ({ id: p.id, text: p.text })),
    flagged: t.flagged,
    warnings: t.warnings.map((w) => w.message),
    errorCode: t.errorCode,
    resumesAt: waitingForReset ? pacificDay().reset.toISOString() : null,
    workerIdle,
  };
}

export type TermView = {
  id: string;
  source: string;
  english: string;
  kind: TermKind;
  gender: GlossaryTerm["gender"];
  notes: string | null;
  confirmed: boolean;
  /** The chapter where this first appeared, and what it said after each chapter. Empty for names added by hand. */
  firstPosition: number | null;
  history: { position: number; notes: string }[];
};

export function termView(t: GlossaryTerm, history: { position: number; notes: string }[] = []): TermView {
  return {
    id: t.id,
    source: t.sourceTerm,
    english: t.englishTerm,
    kind: t.kind,
    gender: t.gender,
    notes: t.notes,
    confirmed: t.confirmed,
    firstPosition: t.firstPosition === null ? null : Number(t.firstPosition),
    history,
  };
}
