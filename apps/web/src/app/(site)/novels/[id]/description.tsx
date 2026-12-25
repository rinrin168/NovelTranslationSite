"use client";

import { useState } from "react";

/**
 * Descriptions copied from a site often arrive as one long block. Each of its lines is a paragraph, and a long
 * one is broken again after a sentence, about every 350 characters. The saved text is not changed.
 */
function paragraphs(text: string): string[] {
  return text.split(/\n+/).flatMap((line) => {
    const out: string[] = [];
    let current = "";
    for (const sentence of line.match(/[^.!?。！？]*(?:[.!?。！？]+["”’」』)]*\s*|$)/g) ?? [line]) {
      current += sentence;
      // Break only where a sentence really ends: a space follows, or it is Chinese punctuation.
      if (current.length >= 350 && /(\s|[。！？”」』])$/.test(sentence)) {
        out.push(current.trim());
        current = "";
      }
    }
    const rest = current.trim();
    // A few words left over stay with the paragraph before them.
    if (rest && rest.length < 120 && out.length > 0) out[out.length - 1] += ` ${rest}`;
    else if (rest) out.push(rest);
    return out;
  });
}

/** A long description shows its first lines, so the chapters stay within reach. */
export function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const parts = paragraphs(text);
  const long = text.length > 420 || parts.length > 3;
  return (
    <>
      <div id="novel-description" className={`about-text${long && !open ? " clamped" : ""}`}>
        {parts.map((part, i) => (
          <p key={i}>{part}</p>
        ))}
      </div>
      {long && (
        <button type="button" className="btn btn-quiet" aria-expanded={open} aria-controls="novel-description" onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}
