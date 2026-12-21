"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { limitChapters, LIMITS, MAX_IMPORT_CHAPTERS_PER_REQUEST, type BookChapter } from "@nt/shared";
import { readBook, type ParsedBook } from "@/lib/book-import";

type Phase = "choose" | "reading" | "preview" | "importing";

// Each request stays well under the 4.5 MB a request may carry online.
const MAX_REQUEST_BYTES = 3_000_000;

const chars = (c: BookChapter) => c.paragraphs.join("").length;

/** The next batch of chapters: as many as fit in one request. */
function takeBatch(chapters: BookChapter[], from: number): BookChapter[] {
  const batch: BookChapter[] = [];
  let bytes = 0;
  for (let i = from; i < chapters.length && batch.length < MAX_IMPORT_CHAPTERS_PER_REQUEST; i++) {
    const size = new TextEncoder().encode(JSON.stringify(chapters[i])).length;
    if (batch.length > 0 && bytes + size > MAX_REQUEST_BYTES) break;
    batch.push(chapters[i]);
    bytes += size;
  }
  return batch;
}

export function ImportForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("choose");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [book, setBook] = useState<ParsedBook | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<"zh" | "en">("zh");
  const [translateNow, setTranslateNow] = useState(5);
  // Where an import that stopped can carry on from.
  const [novelId, setNovelId] = useState<string | null>(null);
  const [done, setDone] = useState(0);

  async function choose(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPhase("reading");
    try {
      const parsed = await readBook(file, setStatus);
      setBook(parsed);
      setTitle(parsed.title);
      setLanguage(parsed.language);
      setTranslateNow(Math.min(5, parsed.chapters.length));
      setNovelId(null);
      setDone(0);
      setPhase("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "This file couldn\u2019t be read.");
      setPhase("choose");
    }
    if (input.current) input.current.value = "";
  }

  async function post(path: string, body: unknown) {
    let res: Response;
    try {
      res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch {
      throw new Error("Couldn\u2019t reach the site. Check your connection, then press Import again to carry on.");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `The site answered with error ${res.status}. Press Import to try again.`);
    return data;
  }

  async function run() {
    if (!book) return;
    setError(null);
    setStatus("Creating the novel…");
    setPhase("importing");
    try {
      const chapters = limitChapters(book.chapters, language === "zh" ? LIMITS.maxChapterChars : 100_000);
      let id = novelId;
      if (!id) {
        const made = await post("/api/imports", { title: title.trim() || book.title, asIs: language === "en" });
        id = made.id as string;
        setNovelId(id);
      }
      let at = done;
      while (at < chapters.length) {
        const batch = takeBatch(chapters, at);
        const translateFirst = language === "zh" ? Math.max(0, Math.min(batch.length, translateNow - at)) : 0;
        await post(`/api/imports/${id}/chapters`, { chapters: batch, translateFirst });
        at += batch.length;
        setDone(at);
        setStatus(`Added ${at} of ${chapters.length} chapters`);
      }
      router.push(`/novels/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The import stopped. Press Import to carry on.");
      setPhase("preview");
    }
  }

  if (phase === "choose" || phase === "reading") {
    return (
      <div className="stack mt-6">
        <div className="field">
          <label htmlFor="book">PDF or ePub file</label>
          <input
            id="book"
            ref={input}
            type="file"
            accept=".pdf,.epub,application/pdf,application/epub+zip"
            className="input"
            disabled={phase === "reading"}
            onChange={(e) => void choose(e.target.files?.[0])}
          />
          <p className="hint">A scanned PDF (pictures of pages) has no text to read.</p>
        </div>
        {phase === "reading" && (
          <p role="status" className="muted">
            {status || "Reading the file"}…
          </p>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  if (!book) return null;
  const chapters = limitChapters(book.chapters, language === "zh" ? LIMITS.maxChapterChars : 100_000);
  const importing = phase === "importing";
  return (
    <form
      className="stack mt-6"
      onSubmit={(e) => {
        e.preventDefault();
        void run();
      }}
    >
      <div className="field">
        <label htmlFor="title">Title</label>
        <input id="title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} disabled={importing || novelId !== null} required />
      </div>
      <fieldset className="field" disabled={importing || novelId !== null}>
        <legend>Language of the book</legend>
        <label className="choice">
          <input type="radio" name="language" checked={language === "zh"} onChange={() => setLanguage("zh")} /> Chinese, to be translated
        </label>
        <label className="choice">
          <input type="radio" name="language" checked={language === "en"} onChange={() => setLanguage("en")} /> English, read as it is
        </label>
        <p className="hint">Detected: {book.language === "zh" ? "Chinese" : "English"}. Change it if that is wrong.</p>
      </fieldset>
      {language === "zh" && (
        <div className="field">
          <label htmlFor="now">Translate now: the first chapters</label>
          <input
            id="now"
            type="number"
            className="input"
            min={0}
            max={chapters.length}
            value={translateNow}
            disabled={importing}
            onChange={(e) => setTranslateNow(Math.max(0, Math.min(chapters.length, Number(e.target.value) || 0)))}
          />
          <p className="hint">
            The free daily limit covers about 450 chapters a day. The others are saved without a translation, and you
            translate them later from the novel&rsquo;s page.
          </p>
        </div>
      )}
      <section aria-label="Chapters found">
        <p>
          <strong>{chapters.length}</strong> {chapters.length === 1 ? "chapter" : "chapters"} found, {chapters.reduce((n, c) => n + chars(c), 0).toLocaleString()} characters.
        </p>
        <ol className="import-list">
          {chapters.slice(0, 8).map((c, i) => (
            <li key={i}>
              {c.title} <span className="muted">· {chars(c).toLocaleString()} characters</span>
            </li>
          ))}
        </ol>
        {chapters.length > 8 && <p className="muted">and {chapters.length - 8} more</p>}
        {book.warnings.map((w) => (
          <p key={w} className="muted">
            {w}
          </p>
        ))}
      </section>
      {importing && (
        <p role="status" className="muted">
          {status || "Creating the novel…"}
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={importing || chapters.length === 0}>
          {importing ? "Importing" : novelId ? "Carry on importing" : "Import"}
        </button>
        {!importing && novelId === null && (
          <button type="button" className="btn btn-quiet" onClick={() => setPhase("choose")}>
            Choose another file
          </button>
        )}
      </div>
    </form>
  );
}
