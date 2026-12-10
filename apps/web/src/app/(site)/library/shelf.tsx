"use client";

import Link from "next/link";
import { useState } from "react";
import { Spine } from "@/components/spine";

export type ShelfBook = { id: string; title: string; originalTitle: string | null; progress: string; cover: string | null };

/** A shelf of spines with title and progress. A search box appears once there are more than 12 novels. */
export function Shelf({ books }: { books: ShelfBook[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q
    ? books.filter((b) => b.title.toLowerCase().includes(q) || (b.originalTitle ?? "").includes(query.trim()))
    : books;

  return (
    <div className="stack">
      {books.length > 12 && (
        <div className="field">
          <label htmlFor="shelf-search" className="sr-only">
            Search novels
          </label>
          <input
            id="shelf-search"
            type="search"
            className="input"
            placeholder="Search novels"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      {shown.length === 0 ? (
        <div className="row">
          <p>No novels match &lsquo;{query.trim()}&rsquo;.</p>
          <button type="button" className="btn btn-quiet" onClick={() => setQuery("")}>
            Clear search
          </button>
        </div>
      ) : (
        <ul className="shelf">
          {shown.map((b) => (
            <li key={b.id}>
              <Link href={`/novels/${b.id}`} className="book">
                <Spine id={b.id} title={b.originalTitle || b.title} cover={b.cover} />
                <strong>{b.title}</strong>
                <span className="muted small">{b.progress}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
