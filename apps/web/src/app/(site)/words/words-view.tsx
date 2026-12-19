"use client";

import { useState } from "react";
import { Download, Trash2 } from "lucide-react";

export type WordView = {
  id: string;
  word: string;
  pinyin: string;
  meaning: string;
  exampleZh: string | null;
  exampleEn: string | null;
  dueAt: string;
  reps: number;
};

type Grade = "again" | "good" | "easy";

export function WordsView({ initial }: { initial: WordView[] }) {
  const [words, setWords] = useState(initial);
  const [now] = useState(() => Date.now());
  const [reviewing, setReviewing] = useState(false);
  // The cards still to go in this review, in order. A card marked "again" comes back at the end.
  const [queue, setQueue] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const due = words.filter((w) => new Date(w.dueAt).getTime() <= now);
  const byId = new Map(words.map((w) => [w.id, w]));
  const card = reviewing ? byId.get(queue[0]) : undefined;

  function start() {
    setQueue(due.map((w) => w.id));
    setShown(false);
    setError(null);
    setReviewing(true);
  }

  async function grade(g: Grade) {
    if (!card) return;
    setError(null);
    try {
      const res = await fetch(`/api/vocab/${card.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade: g }),
      });
      if (!res.ok) throw new Error();
      setQueue((q) => (g === "again" ? [...q.slice(1), q[0]] : q.slice(1)));
      setShown(false);
    } catch {
      setError("Couldn’t save your answer. Try again.");
    }
  }

  async function remove(id: string) {
    setError(null);
    const res = await fetch(`/api/vocab/${id}`, { method: "DELETE" });
    if (res.ok || res.status === 404) setWords((list) => list.filter((w) => w.id !== id));
    else setError("Couldn’t delete the word. Try again.");
  }

  if (words.length === 0) {
    return (
      <div className="empty">
        <h2>No words yet</h2>
        <p className="muted">While reading, turn on Chinese in the top bar, then tap a word to see what it means and save it here.</p>
      </div>
    );
  }

  if (reviewing) {
    if (!card) {
      return (
        <div className="empty">
          <h2>All done for now</h2>
          <p className="muted">The words you got wrong will come back sooner, and the rest in a few days.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setReviewing(false)}>
            Back to your words
          </button>
        </div>
      );
    }
    return (
      <section className="stack review" aria-label="Review">
        <p className="muted">{queue.length} left</p>
        <p lang="zh" className="word-zh review-word">
          {card.word}
        </p>
        {shown ? (
          <>
            <p className="word-pinyin">{card.pinyin}</p>
            <p>{card.meaning}</p>
            {card.exampleZh && (
              <p className="muted">
                <span lang="zh">{card.exampleZh}</span>
                <br />
                {card.exampleEn}
              </p>
            )}
            <div className="row">
              <button type="button" className="btn btn-secondary" onClick={() => void grade("again")}>
                Again
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void grade("good")}>
                Good
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => void grade("easy")}>
                Easy
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setShown(true)} autoFocus>
            Show answer
          </button>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" className="btn btn-quiet" onClick={() => setReviewing(false)}>
          Stop reviewing
        </button>
      </section>
    );
  }

  return (
    <div className="stack">
      <div className="row">
        <p className="muted">
          {words.length} {words.length === 1 ? "word" : "words"} · {due.length} to review
        </p>
        <button type="button" className="btn btn-primary" onClick={start} disabled={due.length === 0}>
          {due.length === 0 ? "Nothing to review" : `Review ${due.length}`}
        </button>
        <a className="btn btn-secondary" href="/api/vocab/export" download>
          <Download className="icon" aria-hidden />
          Export for Anki
        </a>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <ul className="word-list">
        {words.map((w) => (
          <li key={w.id}>
            <span lang="zh" className="word-zh word-list-zh">
              {w.word}
            </span>
            <span>
              <span className="word-pinyin">{w.pinyin}</span>
              <br />
              {w.meaning}
            </span>
            <button type="button" className="btn btn-icon" aria-label={`Delete ${w.word}`} onClick={() => void remove(w.id)}>
              <Trash2 className="icon" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
