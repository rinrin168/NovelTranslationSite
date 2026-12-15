"use client";

import { useEffect, useState } from "react";

type PinyinFn = (text: string, options: { type: "array" }) => string[];

// The pinyin tables are large, so they load only when a reader turns pinyin on.
let loaded: Promise<PinyinFn> | null = null;
const load = () => (loaded ??= import("pinyin-pro").then((m) => m.pinyin as PinyinFn));

/** Chinese text with the pinyin of each character above it. The reading of a character follows its word. */
export function PinyinText({ text }: { text: string }) {
  const [pinyin, setPinyin] = useState<PinyinFn | null>(null);
  useEffect(() => {
    let on = true;
    void load().then((fn) => on && setPinyin(() => fn));
    return () => {
      on = false;
    };
  }, []);
  if (!pinyin) return <>{text}</>;
  const chars = [...text];
  const reading = pinyin(text, { type: "array" });
  // Characters and readings line up one to one. If they ever do not, show the plain text.
  if (reading.length !== chars.length) return <>{text}</>;
  return (
    <>
      {chars.map((char, i) =>
        /\p{Script=Han}/u.test(char) ? (
          <ruby key={i}>
            {char}
            <rp>(</rp>
            <rt>{reading[i]}</rt>
            <rp>)</rp>
          </ruby>
        ) : (
          char
        ),
      )}
    </>
  );
}
