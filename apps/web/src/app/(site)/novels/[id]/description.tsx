"use client";

import { useState } from "react";

/** A long description shows its first lines, so the chapters stay within reach. */
export function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 420 || text.split("\n").length > 6;
  return (
    <>
      <p id="novel-description" className={`whitespace-pre-line${long && !open ? " clamped" : ""}`}>
        {text}
      </p>
      {long && (
        <button type="button" className="btn btn-quiet" aria-expanded={open} aria-controls="novel-description" onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}
