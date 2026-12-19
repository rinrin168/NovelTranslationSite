"use client";

import { useEffect, useState } from "react";
import { BookmarkPlus, Check } from "lucide-react";
import { Modal } from "@/components/modal";
import { usePinyin } from "@/components/pinyin";

type Entry = { pinyin: string; meanings: string[] };
type Found = { word: string; entries: Entry[]; chars: { char: string; pinyin: string; meaning: string }[]; saved: boolean };

/** The meaning of a Chinese word the reader tapped, with a button to save it for later study. */
export function WordCard({
  index,
  zh,
  en,
  novelId,
  chapterId,
  onClose,
}: {
  /** Where in the sentence the reader tapped. */
  index: number;
  /** The Chinese sentence the word was in, and its English. */
  zh: string;
  en: string;
  novelId: string;
  chapterId: string;
  onClose: () => void;
}) {
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const word = found?.word ?? "";
  const guess = usePinyin(word, Boolean(word));

  useEffect(() => {
    let on = true;
    fetch(`/api/dictionary?s=${encodeURIComponent(zh)}&i=${index}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error();
        return (await res.json()) as Found;
      })
      .then((data) => {
        if (!on) return;
        setFound(data);
        setSaved(data.saved);
      })
      .catch(() => on && setError("The dictionary didn’t answer. Try again in a moment."));
    return () => {
      on = false;
    };
  }, [zh, index]);

  const first = found?.entries[0];
  const reading = first?.pinyin ?? guess?.join(" ") ?? "";

  async function save() {
    setBusy(true);
    setError(null);
    try {
      // A word the dictionary lacks is saved with the meanings of its characters.
      const meaning = found?.entries.length
        ? found.entries.map((e) => e.meanings.slice(0, 3).join("; ")).join(" | ")
        : (found?.chars.map((c) => `${c.char}: ${c.meaning}`).join(" + ") ?? "");
      const res = await fetch("/api/vocab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word, pinyin: reading, meaning, exampleZh: zh, exampleEn: en, novelId, chapterId }),
      });
      if (!res.ok) throw new Error();
      setSaved(true);
    } catch {
      setError("Couldn’t save the word. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Word"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-secondary" onClick={() => void save()} disabled={busy || saved || !found}>
          {saved ? <Check className="icon" aria-hidden /> : <BookmarkPlus className="icon" aria-hidden />}
          {saved ? "Saved to your words" : busy ? "Saving" : "Save to study"}
        </button>
      }
    >
      <div className="stack">
        <p className="word-head">
          <span lang="zh" className="word-zh">
            {word}
          </span>
          <span className="word-pinyin">{reading}</span>
        </p>
        {!found && !error && (
          <div aria-hidden>
            <div className="skeleton" />
            <div className="skeleton" style={{ width: "60%" }} />
          </div>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {found && found.entries.length === 0 && (
          <p className="muted">This word isn&rsquo;t in the dictionary. Its characters are below.</p>
        )}
        {found?.entries.map((entry, i) => (
          <div key={i}>
            {found.entries.length > 1 && <p className="word-pinyin">{entry.pinyin}</p>}
            <ol className="word-meanings">
              {entry.meanings.map((m, j) => (
                <li key={j}>{m}</li>
              ))}
            </ol>
          </div>
        ))}
        {found && found.chars.length > 0 && (
          <div>
            <h3 className="word-sub">Characters</h3>
            <ul className="word-chars">
              {found.chars.map((c, i) => (
                <li key={i}>
                  <span lang="zh">{c.char}</span> <span className="word-pinyin">{c.pinyin}</span> {c.meaning}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="muted word-credit">Dictionary: CC-CEDICT, CC BY-SA 4.0</p>
        <div>
          <h3 className="word-sub">In this sentence</h3>
          <p lang="zh">{zh}</p>
          <p className="muted">{en}</p>
        </div>
      </div>
    </Modal>
  );
}
