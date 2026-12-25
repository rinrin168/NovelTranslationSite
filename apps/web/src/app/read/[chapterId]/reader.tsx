"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Bookmark, Flag, Info, Languages, List, Pencil, SlidersHorizontal, TriangleAlert, Users, WifiOff } from "lucide-react";
import { alignSentences, LIMITS, type Para } from "@nt/shared";
import { ChapterStatus } from "@/components/chapter-status";
import { formatTime } from "@/components/states";
import { ChineseLine } from "@/components/pinyin";
import { MoreMenu } from "@/components/more-menu";
import { SHOW_CHINESE, SHOW_PINYIN, useStoredFlag } from "@/lib/prefs";
import { anyOf, renameWith, TYPEFACES, useDisplay, useNameRules } from "@/lib/reader-tools";
import type { TermView, TranslationView } from "@/lib/views";
import { ChapterOptions } from "./chapter-options";
import { WordCard } from "./word-card";
import { ChaptersDialog, DisplayDialog, NamesDialog, WikiDialog, type ChapterLink } from "./tools";
import { PageMotion } from "@/components/page-motion";

type Props = {
  chapterId: string;
  novel: { id: string; title: string };
  position: number;
  rawTitle: string | null;
  raw: Para[];
  sourceUrl: string | null;
  scrollPercent: number;
  hasNextLink: boolean;
  previousId: string | null;
  nextId: string | null;
  initial: TranslationView | null;
  chapters: ChapterLink[];
  terms: TermView[];
  bookmarks: { id: string; paragraphId: number; note: string }[];
  /** An imported English book: nothing to translate and no Chinese to show. */
  asIs: boolean;
};

type Panel = "display" | "chapters" | "names" | "wiki";
const TOOLS = [
  ["display", "Display", SlidersHorizontal],
  ["chapters", "Chapters", List],
  ["names", "Edit names", Pencil],
  ["wiki", "Lore wiki", Users],
] as const;

const WORKING = new Set(["queued", "fetching", "translating", "checking"]);

export function Reader({ chapterId, novel, position, rawTitle, raw, sourceUrl, scrollPercent, hasNextLink, previousId, nextId, initial, chapters, terms: initialTerms, bookmarks, asIs }: Props) {
  const [view, setView] = useState(initial);
  const [terms, setTerms] = useState(initialTerms);
  const [open, setOpen] = useState<Panel | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<{ id: number; text: string } | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [lookUp, setLookUp] = useState("");
  const [display, saveDisplay] = useDisplay();
  const [rules, saveRules] = useNameRules(novel.id);
  const [offline, setOffline] = useState(false);
  const optionsDialog = useRef<HTMLDialogElement>(null);
  const [chineseWanted, setShowChinese] = useStoredFlag(SHOW_CHINESE, false);
  const showChinese = chineseWanted && !asIs;
  const [showPinyin, setShowPinyin] = useStoredFlag(SHOW_PINYIN, false);
  const [langOpen, setLangOpen] = useState(false);
  // The word the reader tapped, with the sentence it was in.
  const [picked, setPicked] = useState<{ index: number; zh: string; en: string } | null>(null);
  const chinese = (zh: string, en = "") => <ChineseLine text={zh} pinyin={showPinyin} onPick={(index) => setPicked({ index, zh, en })} />;
  const [announcement, setAnnouncement] = useState("");
  const barHidden = useHideOnScroll();
  const working = view ? WORKING.has(view.status) : false;

  // Ask the server for progress every two seconds while the chapter is being translated.
  useEffect(() => {
    if (!view || !working) return;
    let stopped = false;
    const timer = setTimeout(async () => {
      try {
        // A request that never answers must not stop the polling, so give up after 10 seconds.
        const res = await fetch(`/api/translations/${view.id}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
        if (!res.ok) throw new Error(String(res.status));
        const next: TranslationView = await res.json();
        if (stopped) return;
        setOffline(false);
        if (next.done > view.done) setAnnouncement(`Part ${next.done} of ${next.total} translated.`);
        if (next.status === "done" && view.status !== "done") setAnnouncement("Chapter translated.");
        setView(next);
        // A finished translation may have brought new names with it.
        if (next.status === "done") {
          const found = await fetch(`/api/novels/${novel.id}/glossary`, { cache: "no-store" });
          if (found.ok) setTerms(await found.json());
        }
      } catch {
        if (!stopped) {
          setOffline(true);
          setView({ ...view }); // Try again on the next tick.
        }
      }
    }, LIMITS.pollMs);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [view, working, novel.id]);

  useReadingPlace(chapterId, scrollPercent, view?.status === "done");

  async function saveParagraph() {
    if (!view || !draft) return;
    const res = await fetch(`/api/translations/${view.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paragraphId: draft.id, text: draft.text }),
    }).catch(() => null);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      return setEditError(body?.error ?? "That didn't save. Check your connection and try again.");
    }
    setView({ ...view, paragraphs: view.paragraphs.map((p) => (p.id === draft.id ? { ...p, text: draft.text.trim() } : p)) });
    setDraft(null);
    setAnnouncement("Paragraph saved.");
  }

  const flagged = new Set(view?.flagged ?? []);

  // Bookmarked paragraphs, with the note on each.
  const [marks, setMarks] = useState(() => new Map(bookmarks.map((b) => [b.paragraphId, { id: b.id, note: b.note }])));
  async function toggleBookmark(paraId: number, excerpt: string) {
    const current = marks.get(paraId);
    if (current) {
      const before = marks;
      setMarks((m) => new Map([...m].filter(([k]) => k !== paraId)));
      const res = await fetch(`/api/bookmarks/${current.id}`, { method: "DELETE" }).catch(() => null);
      if (res && !res.ok && res.status !== 404) {
        setMarks(before);
        return setAnnouncement("That didn't save. Check your connection and try again.");
      }
      return setAnnouncement("Bookmark removed.");
    }
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chapterId, paragraphId: paraId, excerpt: excerpt.slice(0, 600) }),
    }).catch(() => null);
    if (!res?.ok) return setAnnouncement("That didn't save. Check your connection and try again.");
    const saved: { id: string; note: string } = await res.json();
    setMarks((m) => new Map(m).set(paraId, saved));
    setAnnouncement("Paragraph bookmarked.");
  }
  async function saveNote(paraId: number, note: string) {
    const current = marks.get(paraId);
    if (!current || current.note === note.trim()) return;
    const res = await fetch(`/api/bookmarks/${current.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    }).catch(() => null);
    if (!res?.ok) return setAnnouncement("The note didn't save. Check your connection and try again.");
    setMarks((m) => new Map(m).set(paraId, { ...current, note: note.trim() }));
  }

  async function toggleFlag(paraId: number) {
    if (!view) return;
    const on = !flagged.has(paraId);
    const before = view;
    setView({ ...view, flagged: on ? [...view.flagged, paraId] : view.flagged.filter((id) => id !== paraId) });
    const res = await fetch(`/api/translations/${view.id}/flags`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paragraphId: paraId, flagged: on }),
    }).catch(() => null);
    if (!res?.ok) {
      setView(before);
      return setAnnouncement("That didn't save. Check your connection and try again.");
    }
    setAnnouncement(on ? "Paragraph marked as badly translated." : "Mark removed.");
  }

  const [retrying, setRetrying] = useState(false);
  async function retryFlagged() {
    if (!view) return;
    setRetrying(true);
    const res = await fetch(`/api/translations/${view.id}/retranslate-flagged`, { method: "POST" }).catch(() => null);
    setRetrying(false);
    if (!res?.ok) return setAnnouncement("That didn't go through. Check your connection and try again.");
    // The marked paragraphs are being translated again, so the chapter shows as working.
    setView({ ...view, status: "queued", flagged: [], paragraphs: view.paragraphs.filter((p) => !flagged.has(p.id)) });
  }

  // Paragraphs arrive in order, so show the English up to the first one not done yet.
  const english = new Map(view?.paragraphs.map((p) => [p.id, p.text]));
  const shown: { para: Para; text: string }[] = [];
  for (const p of raw) {
    const text = english.get(p.id);
    if (text === undefined) break;
    shown.push({ para: p, text });
  }
  const rename = renameWith(rules);
  const heading = view?.title ? rename(view.title) : rawTitle;
  const headingIsChinese = !view?.title && Boolean(rawTitle);
  // A title that already begins "Chapter 1" or "第1章" is not given the number again.
  const numbered = !heading || !/^(chapter\s*\d+|第\s*[0-9０-９一二三四五六七八九十百千零〇两]+\s*[章节節回话話])/i.test(heading.trim());

  const characters = terms.filter((t) => t.kind === "character").map((t) => rename(t.english));
  const names = display.highlight ? anyOf(characters) : null;

  function show(panel: Panel, search = "") {
    setLookUp(search);
    setOpen(panel);
  }

  /** The paragraph with your name changes applied, and character names that open the wiki. */
  function words(text: string) {
    const renamed = rename(text);
    if (!names) return renamed;
    // Splitting on a captured group puts the names at the odd places.
    return renamed.split(names).map((piece, i) =>
      i % 2 === 0 ? (
        piece
      ) : (
        <button key={i} type="button" className="name-link" onClick={() => show("wiki", piece)}>
          {piece}
        </button>
      ),
    );
  }

  const tools = (
    <div className="reader-tools">
      {TOOLS.map(([panel, label, Icon]) => (
        <button key={panel} type="button" className="btn btn-secondary" onClick={() => show(panel)}>
          <Icon className="icon" aria-hidden />
          {label}
        </button>
      ))}
      {view?.status === "done" && (
        <button
          type="button"
          className="btn btn-secondary"
          aria-pressed={editMode}
          onClick={() => {
            setEditMode(!editMode);
            setDraft(null);
          }}
        >
          <Pencil className="icon" aria-hidden />
          {editMode ? "Done editing" : "Edit text"}
        </button>
      )}
    </div>
  );

  const style = {
    "--reader-size": `${display.size}px`,
    "--reader-width": `${display.width}px`,
    "--reader-leading": display.leading,
    "--reader-gap": `${display.gap}em`,
    "--reader-font": TYPEFACES[display.typeface]?.stack,
    textAlign: display.align,
  } as React.CSSProperties;

  const replaceTerm = (term: TermView) => setTerms((all) => all.map((t) => (t.id === term.id ? term : t)));
  const close = () => setOpen(null);

  return (
    <PageMotion>
    <div className="reader">
      <header
        className="reader-bar sticky top-0 z-10 bg-surface"
        style={barHidden ? { transform: "translateY(-100%)" } : undefined}
      >
        <Link href={`/novels/${novel.id}`} className="btn btn-icon" aria-label={`Back to ${novel.title}`}>
          <ArrowLeft className="icon" aria-hidden />
        </Link>
        <p className="muted">{novel.title}</p>
        <div className="flex">
          <div className="lang-menu" onKeyDown={(e) => e.key === "Escape" && setLangOpen(false)}>
            <button
              type="button"
              className="btn btn-icon"
              aria-pressed={showChinese}
              aria-expanded={langOpen}
              aria-haspopup="true"
              aria-label="Show the Chinese and pinyin"
              onClick={() => setLangOpen(!langOpen)}
            >
              <Languages className="icon" aria-hidden />
            </button>
            {langOpen && asIs && (
              <div className="lang-pop">
                <p className="lang-note">This book was imported in English, so it has no Chinese to show. Books added in Chinese have it here.</p>
              </div>
            )}
            {langOpen && !asIs && (
              <div className="lang-pop" role="group" aria-label="Show the Chinese">
                {(
                  [
                    ["English only", false, false],
                    ["With the Chinese", true, false],
                    ["With Chinese and pinyin", true, true],
                  ] as const
                ).map(([label, zh, py]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={showChinese === zh && (!zh || showPinyin === py)}
                    onClick={() => {
                      setShowChinese(zh);
                      setShowPinyin(py);
                      setLangOpen(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <MoreMenu kind="chapter" id={chapterId} name={heading ?? `Chapter ${position}`} after={`/novels/${novel.id}`}>
            {asIs
              ? undefined
              : (close) => (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      close();
                      optionsDialog.current?.showModal();
                    }}
                  >
                    Translate again
                  </button>
                )}
          </MoreMenu>
          {!asIs && (
            <ChapterOptions
              dialog={optionsDialog}
              chapterId={chapterId}
              sourceUrl={sourceUrl}
              originalText={[rawTitle, ...raw.map((p) => p.text)].filter(Boolean).join("\n")}
              busyTranslating={Boolean(view && ["fetching", "translating", "checking"].includes(view.status))}
            />
          )}
        </div>
      </header>

      <article className="chapter" style={style}>
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/library">Library</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/novels/${novel.id}`}>{novel.title}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Chapter {position}</span>
        </nav>
        <h1>
          {numbered && `${position}. `}
          <span lang={headingIsChinese ? "zh" : undefined}>{heading ?? `Chapter ${position}`}</span>
        </h1>
        {tools}
        {flagged.size > 0 && (
          <div className="notice flagged-bar" role="status">
            <Flag className="icon" aria-hidden />
            <p>
              {flagged.size} {flagged.size === 1 ? "paragraph" : "paragraphs"} marked as badly translated.
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => void retryFlagged()} disabled={retrying}>
              {retrying ? "Sending" : "Translate again"}
            </button>
          </div>
        )}
        {showChinese && view?.title && rawTitle && (
          <p className={`original mb-8${showPinyin ? " with-pinyin" : ""}`} lang="zh">
            {chinese(rawTitle)}
          </p>
        )}

        {shown.map(({ para, text }) => (
          <div key={para.id} id={`p${para.id}`} className={`para${flagged.has(para.id) ? " flagged" : ""}${marks.has(para.id) ? " marked" : ""}`}>
            {draft?.id === para.id ? (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveParagraph();
                }}
              >
                <textarea
                  className="input"
                  aria-label="English paragraph"
                  maxLength={5000}
                  autoFocus
                  value={draft.text}
                  onChange={(e) => setDraft({ id: para.id, text: e.target.value })}
                />
                {editError && (
                  <p className="field-error" role="alert">
                    {editError}
                  </p>
                )}
                <div className="row">
                  <button type="submit" className="btn btn-secondary">
                    Save paragraph
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => setDraft(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : showChinese ? (
              // Each English sentence with its Chinese (and pinyin) right under it.
              alignSentences(para.text, text).map((bead, i) => (
                <div key={i} className="bead">
                  <p>{words(bead.en)}</p>
                  <p className={`original${showPinyin ? " with-pinyin" : ""}`} lang="zh">
                    {chinese(bead.zh, bead.en)}
                  </p>
                </div>
              ))
            ) : (
              <p>{words(text)}</p>
            )}
            {view?.status === "done" && draft?.id !== para.id && (
              <button
                type="button"
                className="para-mark"
                aria-pressed={marks.has(para.id)}
                aria-label={marks.has(para.id) ? "Remove the bookmark" : "Bookmark this paragraph"}
                onClick={() => void toggleBookmark(para.id, text)}
              >
                <Bookmark className="icon" aria-hidden />
              </button>
            )}
            {marks.has(para.id) && draft?.id !== para.id && (
              <input
                className="input para-note"
                aria-label="Note for this bookmark"
                placeholder="Add a note"
                maxLength={1000}
                defaultValue={marks.get(para.id)?.note}
                onBlur={(e) => void saveNote(para.id, e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              />
            )}
            {view?.status === "done" && draft?.id !== para.id && (
              <button
                type="button"
                className="para-flag"
                aria-pressed={flagged.has(para.id)}
                aria-label={flagged.has(para.id) ? "Remove the bad translation mark" : "Mark as badly translated"}
                onClick={() => void toggleFlag(para.id)}
              >
                <Flag className="icon" aria-hidden />
              </button>
            )}
            {editMode && draft?.id !== para.id && (
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setEditError(null);
                  // The saved words, without your on-screen name changes.
                  setDraft({ id: para.id, text });
                }}
              >
                Edit paragraph
              </button>
            )}
          </div>
        ))}

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>

        {view && working && (
          <div className="stack mt-6 font-[family-name:var(--font-ui)]">
            <div className="skeleton" />
            <div className="skeleton" />
            <div className="skeleton" style={{ width: "60%" }} />
            <ChapterStatus status={view.status} done={view.done} total={view.total} resumesAtIso={view.resumesAt} />
          </div>
        )}

        <div className="mt-6 grid gap-4 font-[family-name:var(--font-ui)] text-[length:var(--text-body)]">
          {offline && (
            <Notice kind="warn" icon="offline">
              You&rsquo;re offline. What&rsquo;s already here stays readable.
            </Notice>
          )}
          {view?.status === "queued" && view.resumesAt && (
            <Notice kind="warn">
              Today&rsquo;s free translations are used up. This chapter continues at {formatTime(view.resumesAt)}.
            </Notice>
          )}
          {view?.workerIdle && (
            <Notice kind="warn">Your computer isn&rsquo;t translating right now. Start the worker to continue.</Notice>
          )}
          {view?.status === "failed" && <FailedNotice view={view} onRetry={setView} />}
          {view?.status === "needs_text" && <PasteBox chapterId={chapterId} onSent={setView} current={view} />}
          {!view && <StartTranslation chapterId={chapterId} onStarted={setView} />}
          {view?.status === "done" && view.warnings.length > 0 && (
            <Notice kind="info">
              The translation check noted: {view.warnings.slice(0, 3).join("; ")}
              {view.warnings.length > 3 ? ` and ${view.warnings.length - 3} more` : ""}.
            </Notice>
          )}
        </div>

        <nav className="chapter-end" aria-label="Chapter">
          {previousId && (
            <Link href={`/read/${previousId}`} className="btn btn-secondary" transitionTypes={["nav-back"]}>
              Previous
            </Link>
          )}
          <Link href={`/novels/${novel.id}`} className="btn btn-quiet">
            Chapter list
          </Link>
          {nextId ? (
            // One filled button per page: the paste box has its own while it is showing.
            <Link href={`/read/${nextId}`} transitionTypes={["nav-forward"]} className={`btn ${view?.status === "needs_text" ? "btn-secondary" : "btn-primary"}`}>
              Next
            </Link>
          ) : hasNextLink ? (
            <Link
              href={`/add?novel=${novel.id}&from=${chapterId}`}
              className={`btn ${view?.status === "needs_text" ? "btn-secondary" : "btn-primary"}`}
            >
              Get next chapter
            </Link>
          ) : (
            <Link href={`/add?novel=${novel.id}`} className="btn btn-quiet">
              Add the next chapter
            </Link>
          )}
        </nav>
        {sourceUrl && (
          <p className="hint">
            <a href={sourceUrl} rel="noreferrer noopener" target="_blank">
              Open original page
            </a>
          </p>
        )}
        {shown.length > 6 && tools}
      </article>

      {open === "display" && <DisplayDialog current={display} onSave={saveDisplay} onClose={close} />}
      {open === "chapters" && (
        <ChaptersDialog
          chapters={chapters.map((c) => ({ ...c, title: c.title && rename(c.title) }))}
          currentId={chapterId}
          onClose={close}
        />
      )}
      {open === "names" && (
        <NamesDialog novelId={novel.id} rules={rules} terms={terms} onRules={saveRules} onTerm={replaceTerm} onClose={close} />
      )}
      {picked && <WordCard index={picked.index} zh={picked.zh} en={picked.en} novelId={novel.id} chapterId={chapterId} onClose={() => setPicked(null)} />}
      {open === "wiki" && <WikiDialog novelId={novel.id} terms={terms} position={position} start={lookUp} onTerm={replaceTerm} onClose={close} />}
    </div>
    </PageMotion>
  );
}

function Notice({ kind, icon, children }: { kind: "info" | "warn" | "danger"; icon?: "offline"; children: React.ReactNode }) {
  const Icon = icon === "offline" ? WifiOff : kind === "info" ? Info : TriangleAlert;
  return (
    <div className={`notice${kind === "info" ? "" : ` notice-${kind}`}`} role={kind === "danger" ? "alert" : "status"}>
      <Icon className="icon" aria-hidden />
      <div className="stack">{children}</div>
    </div>
  );
}

/** AI provider down: finished parts stay visible, with a Try again button. */
function FailedNotice({ view, onRetry }: { view: TranslationView; onRetry: (v: TranslationView) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (view.errorCode === "too_long") {
    return <Notice kind="danger">This chapter is over 30,000 characters. Split it into two chapters and add them again.</Notice>;
  }
  async function retry() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/translations/${view.id}/resume`, { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError("That didn't go through. Check your connection and try again.");
    onRetry({ ...view, status: "queued", errorCode: null, workerIdle: false });
  }
  return (
    <Notice kind="danger">
      <p>Gemini didn&rsquo;t answer. Finished parts are saved.</p>
      {error && <p>{error}</p>}
      <div>
        <button type="button" className="btn btn-secondary" onClick={retry} disabled={busy}>
          {busy ? "Trying again" : "Try again"}
        </button>
      </div>
    </Notice>
  );
}

/** Page cannot be read: paste the chapter text to continue. */
function PasteBox({ chapterId, current, onSent }: { chapterId: string; current: TranslationView; onSent: (v: TranslationView) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send(form: FormData) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/chapters/${chapterId}/text`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: String(form.get("text") ?? "") }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      return setError(body?.error ?? "The text wasn't sent. Check your connection and try again.");
    }
    onSent({ ...current, status: "queued", errorCode: null, paragraphs: [], title: null, done: 0 });
    window.location.reload();
  }
  return (
    <Notice kind="warn">
      <p>We couldn&rsquo;t read this page. Paste the chapter text to continue.</p>
      <form
        onSubmit={(e) => {
          // Not `action`: that would hold back the busy state until the request ends, allowing a second click.
          e.preventDefault();
          void send(new FormData(e.currentTarget));
        }} className="stack" noValidate>
        <div className="field">
          <label htmlFor="paste">Chinese text</label>
          <textarea
            id="paste"
            name="text"
            lang="zh"
            className="input"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "paste-error" : undefined}
          />
          {error && <p id="paste-error" className="field-error">{error}</p>}
        </div>
        <div>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Sending" : "Translate chapter"}
          </button>
        </div>
      </form>
    </Notice>
  );
}

/** Returns you to where you were in this chapter, and saves your place as you scroll. */
function useReadingPlace(chapterId: string, saved: number, ready: boolean) {
  const start = useRef(saved);
  useEffect(() => {
    if (!ready) return;
    const room = () => document.documentElement.scrollHeight - window.innerHeight;
    const frame = requestAnimationFrame(() => {
      // Not at the very start or end: there you want the top of the chapter.
      // A link to a saved passage (#p3) goes to that paragraph instead.
      const target = window.location.hash.length > 1 ? document.getElementById(window.location.hash.slice(1)) : null;
      if (target) target.scrollIntoView({ block: "center" });
      else if (start.current > 2 && start.current < 97 && room() > 0) window.scrollTo(0, (start.current / 100) * room());
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      clearTimeout(timer);
      timer = undefined;
      if (room() <= 0) return;
      const percent = Math.min(100, Math.max(0, (window.scrollY / room()) * 100));
      start.current = percent;
      // keepalive lets the request finish while the page is closing.
      void fetch(`/api/chapters/${chapterId}/progress`, {
        method: "PATCH",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ percent }),
      }).catch(() => {});
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 1000);
    };
    const onHide = () => {
      if (timer) save();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onHide);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onHide);
    };
  }, [chapterId, ready]);
}

/** The reader bar hides as you scroll down and returns as you scroll up. */
function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last.current) < 8) return;
      setHidden(y > last.current && y > 80);
      last.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return hidden;
}

/** A chapter saved by an import, not translated yet: translate it now. */
function StartTranslation({ chapterId, onStarted }: { chapterId: string; onStarted: (view: TranslationView) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/chapters/${chapterId}/translate`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "That didn\u2019t go through. Try again.");
      const next = await fetch(`/api/translations/${data.translationId}`, { cache: "no-store" });
      if (!next.ok) throw new Error("Started, but the chapter couldn\u2019t be loaded. Reload the page.");
      onStarted((await next.json()) as TranslationView);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn\u2019t go through. Try again.");
      setBusy(false);
    }
  }

  return (
    <Notice kind="warn">
      <div className="stack">
        <p>This chapter hasn&rsquo;t been translated yet.</p>
        <div>
          <button type="button" className="btn btn-primary" onClick={() => void start()} disabled={busy}>
            {busy ? "Starting" : "Translate this chapter"}
          </button>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Notice>
  );
}
