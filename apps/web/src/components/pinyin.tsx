"use client";

import { useEffect, useState } from "react";

type PinyinFn = (text: string, options: { type: "array" }) => string[];

// The pinyin tables are large, so they load only when a reader turns pinyin on or taps a word.
let loaded: Promise<PinyinFn> | null = null;
const load = () => (loaded ??= import("pinyin-pro").then((m) => m.pinyin as PinyinFn));

/** The reading of each character of the text, or null while the tables load. The reading follows the word. */
export function usePinyin(text: string, wanted: boolean): string[] | null {
  const [fn, setFn] = useState<PinyinFn | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let on = true;
    void load().then((f) => on && setFn(() => f));
    return () => {
      on = false;
    };
  }, [wanted]);
  if (!wanted || !fn) return null;
  const reading = fn(text, { type: "array" });
  // Characters and readings line up one to one. If they ever do not, show the plain text.
  return reading.length === [...text].length ? reading : null;
}

const HAN = /\p{Script=Han}/u;

type Segmenter = { segment(text: string): Iterable<{ segment: string; isWordLike?: boolean }> };

/** Splits Chinese into words with the browser's own dictionary; one piece per character where it has none. */
export function splitWords(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (locale: string, options: { granularity: "word" }) => Segmenter }).Segmenter;
  if (!Seg) return [...text];
  return [...new Seg("zh", { granularity: "word" }).segment(text)].map((part) => part.segment);
}

/**
 * Chinese text with the pinyin of each character above it when asked. When `onPick` is given, each word can be
 * tapped (or reached with the keyboard) to look it up.
 */
export function ChineseLine({ text, pinyin: showPinyin = false, onPick }: { text: string; pinyin?: boolean; onPick?: (index: number) => void }) {
  const reading = usePinyin(text, showPinyin);
  const pieces = onPick ? splitWords(text) : [text];
  // Where each piece starts among the characters of the whole text, to find its readings.
  const starts = pieces.map((_, p) => pieces.slice(0, p).reduce((n, piece) => n + [...piece].length, 0));
  return (
    <>
      {pieces.map((piece, p) => {
        const chars = [...piece];
        const start = starts[p];
        const inner = chars.map((char, i) =>
          reading && HAN.test(char) ? (
            <ruby key={i}>
              {char}
              <rp>(</rp>
              <rt>{reading[start + i]}</rt>
              <rp>)</rp>
            </ruby>
          ) : (
            char
          ),
        );
        if (!onPick || !HAN.test(piece)) return <span key={p}>{inner}</span>;
        return (
          <span
            key={p}
            className="zh-word"
            role="button"
            tabIndex={0}
            aria-label={`Look up ${piece}`}
            onClick={() => onPick(start)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPick(start);
              }
            }}
          >
            {inner}
          </span>
        );
      })}
    </>
  );
}
