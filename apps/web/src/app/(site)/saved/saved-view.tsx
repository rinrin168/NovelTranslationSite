"use client";

import Link from "next/link";
import { useState } from "react";
import { Trash2 } from "lucide-react";

export type SavedItem = { id: string; href: string; novel: string; chapter: number; excerpt: string; note: string };

export function SavedView({ initial }: { initial: SavedItem[] }) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    setError(null);
    const res = await fetch(`/api/bookmarks/${id}`, { method: "DELETE" });
    if (res.ok || res.status === 404) setItems((list) => list.filter((i) => i.id !== id));
    else setError("Couldn’t remove the passage. Try again.");
  }

  if (items.length === 0) {
    return (
      <div className="empty">
        <h2>Nothing saved yet</h2>
        <p className="muted">While reading, press the bookmark beside a paragraph to keep it here, with a note if you like.</p>
      </div>
    );
  }
  return (
    <div className="stack">
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <ul className="saved-list">
        {items.map((item) => (
          <li key={item.id}>
            <p className="muted">
              {item.novel} · Chapter {item.chapter}
            </p>
            <blockquote>{item.excerpt}</blockquote>
            {item.note && <p className="saved-note">{item.note}</p>}
            <div className="row">
              <Link href={item.href} className="btn btn-secondary">
                Open in chapter
              </Link>
              <button type="button" className="btn btn-icon" aria-label="Remove this saved passage" onClick={() => void remove(item.id)}>
                <Trash2 className="icon" aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
