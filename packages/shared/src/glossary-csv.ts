// The glossary as CSV, in OpenNovel's four columns, so lists can move between the two.

import { TERM_KINDS, type TermKind } from "./kinds.ts";

export const CSV_HEADER = ["type", "raw_term", "translated_term", "gender"] as const;

export type CsvTerm = {
  kind: TermKind;
  source: string;
  english: string;
  gender: "male" | "female" | "other" | "unknown" | null;
};

/** A spreadsheet would run a cell that starts like this as a formula, so it is written with a ' in front. */
const FORMULA = /^[=+\-@\t\r]/;

export function glossaryCsv(terms: CsvTerm[]): string {
  const cell = (value: string) => {
    const safe = FORMULA.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const rows = terms.map((t) => [t.kind, t.source, t.english, t.gender ?? ""].map(cell).join(","));
  return [CSV_HEADER.join(","), ...rows].join("\r\n") + "\r\n";
}

/** Rows of cells. Handles quoted cells that hold commas, quotes or line breaks. */
function cells(text: string): string[][] {
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const row = rows[rows.length - 1];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        row[row.length - 1] += '"';
        i++;
      } else if (char === '"') quoted = false;
      else row[row.length - 1] += char;
    } else if (char === '"' && row[row.length - 1] === "") quoted = true;
    else if (char === ",") row.push("");
    else if (char === "\n") rows.push([""]);
    else if (char !== "\r") row[row.length - 1] += char;
  }
  return rows;
}

/** The terms in a CSV file, and the line numbers that could not be used. */
export function parseGlossaryCsv(text: string): { terms: CsvTerm[]; skipped: number[] } {
  const terms = new Map<string, CsvTerm>();
  const skipped: number[] = [];
  cells(text.replace(/^﻿/, "")).forEach((row, index) => {
    const [type = "", source = "", english = "", gender = ""] = row.map((c) =>
      c.trim().replace(/^'(?=[=+\-@])/, ""),
    );
    if (!row.some((c) => c.trim())) return;
    if (index === 0 && type.toLowerCase() === CSV_HEADER[0]) return;
    const kind = type.toLowerCase().replace(/s$/, "");
    if (!(TERM_KINDS as readonly string[]).includes(kind) || !source || !english || source.length > 80 || english.length > 80) {
      skipped.push(index + 1);
      return;
    }
    const g = gender.toLowerCase();
    terms.set(source, {
      kind: kind as TermKind,
      source,
      english,
      gender: kind !== "character" ? null : g === "male" || g === "female" || g === "other" ? g : "unknown",
    });
  });
  return { terms: [...terms.values()], skipped };
}
