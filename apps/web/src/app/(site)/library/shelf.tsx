"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Meter } from "@/components/meter";
import { MoreMenu } from "@/components/more-menu";
import { Spine } from "@/components/spine";

export type ShelfBook = { id: string; title: string; originalTitle: string | null; progress: string; percent: number | null; cover: string | null };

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
          {shown.map((b, i) => (
            <li key={b.id} style={{ "--i": i } as React.CSSProperties}>
              <Link href={`/novels/${b.id}`} className="book">
                <span className="book-stand">
                  <Spine id={b.id} title={b.originalTitle || b.title} cover={b.cover} />
                </span>
                <span className="book-label">
                  <strong>{b.title}</strong>
                  <span className="muted small">{b.progress}</span>
                  {b.percent != null && <Meter percent={b.percent} label={`${b.title}: ${b.progress}`} />}
                </span>
              </Link>
              <MoreMenu kind="novel" id={b.id} name={b.title}>
                {() => (
                  <Link href={`/novels/${b.id}/details`} className="btn btn-secondary">
                    Edit details
                  </Link>
                )}
              </MoreMenu>
            </li>
          ))}
          {!q && (
            <li style={{ "--i": shown.length } as React.CSSProperties}>
              <Link href="/novels/new" className="book book-add">
                <span className="book-stand">
                  <span className="add-tile">
                    <Plus className="icon" aria-hidden />
                  </span>
                </span>
                <span className="book-label">
                  <strong>Add a novel</strong>
                  <span className="muted small">Start another shelf</span>
                </span>
              </Link>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
