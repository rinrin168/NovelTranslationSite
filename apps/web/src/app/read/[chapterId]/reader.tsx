"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Info, Languages, List, Pencil, SlidersHorizontal, TriangleAlert, Users, WifiOff } from "lucide-react";
import { LIMITS, type Para } from "@nt/shared";
import { ChapterStatus } from "@/components/chapter-status";
import { formatTime } from "@/components/states";
import { SHOW_CHINESE, useStoredFlag } from "@/lib/prefs";
import { anyOf, renameWith, TYPEFACES, useDisplay, useNameRules } from "@/lib/reader-tools";
import type { TermView, TranslationView } from "@/lib/views";
import { ChapterOptions } from "./chapter-options";
import { ChaptersDialog, DisplayDialog, NamesDialog, WikiDialog, type ChapterLink } from "./tools";

type Props = {
  chapterId: string;
  novel: { id: string; title: string };
  position: number;
  rawTitle: string | null;
  raw: Para[];
  sourceUrl: string | null;
  previousId: string | null;
  nextId: string | null;
  initial: TranslationView | null;
  chapters: ChapterLink[];
  terms: TermView[];
};

type Panel = "display" | "chapters" | "names" | "wiki";
const TOOLS = [
  ["display", "Display", SlidersHorizontal],
  ["chapters", "Chapters", List],
  ["names", "Edit names", Pencil],
  ["wiki", "Lore wiki", Users],
] as const;

const WORKING = new Set(["queued", "fetching", "translating", "checking"]);

export function Reader({ chapterId, novel, position, rawTitle, raw, sourceUrl, previousId, nextId, initial, chapters, terms: initialTerms }: Props) {
  const [view, setView] = useState(initial);
  const [terms, setTerms] = useState(initialTerms);
  const [open, setOpen] = useState<Panel | null>(null);
  const [lookUp, setLookUp] = useState("");
  const [display, saveDisplay] = useDisplay();
  const [rules, saveRules] = useNameRules(novel.id);
  const [offline, setOffline] = useState(false);
  const [showChinese, setShowChinese] = useStoredFlag(SHOW_CHINESE, false);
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
          <button
            type="button"
            className="btn btn-icon"
            aria-pressed={showChinese}
            aria-label="Show the Chinese"
            onClick={() => setShowChinese(!showChinese)}
          >
            <Languages className="icon" aria-hidden />
          </button>
          <ChapterOptions
            chapterId={chapterId}
            originalText={[rawTitle, ...raw.map((p) => p.text)].filter(Boolean).join("\n")}
            busyTranslating={Boolean(view && ["fetching", "translating", "checking"].includes(view.status))}
          />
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
          {position}. <span lang={headingIsChinese ? "zh" : undefined}>{heading ?? `Chapter ${position}`}</span>
        </h1>
        {tools}
        {showChinese && view?.title && rawTitle && (
          <p className="original mb-8" lang="zh">
            {rawTitle}
          </p>
        )}

        {shown.map(({ para, text }) => (
          <div key={para.id} className="para">
            <p>{words(text)}</p>
            {showChinese && (
              <p className="original" lang="zh">
                {para.text}
              </p>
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
          {!view && <Notice kind="warn">This chapter has no translation yet.</Notice>}
          {view?.status === "done" && view.warnings.length > 0 && (
            <Notice kind="info">
              The translation check noted: {view.warnings.slice(0, 3).join("; ")}
              {view.warnings.length > 3 ? ` and ${view.warnings.length - 3} more` : ""}.
            </Notice>
          )}
        </div>

        <nav className="chapter-end" aria-label="Chapter">
          {previousId && (
            <Link href={`/read/${previousId}`} className="btn btn-secondary">
              Previous
            </Link>
          )}
          <Link href={`/novels/${novel.id}`} className="btn btn-quiet">
            Chapter list
          </Link>
          {nextId ? (
            // One filled button per page: the paste box has its own while it is showing.
            <Link href={`/read/${nextId}`} className={`btn ${view?.status === "needs_text" ? "btn-secondary" : "btn-primary"}`}>
              Next
            </Link>
          ) : sourceUrl ? (
            <a href={sourceUrl} className="btn btn-quiet" rel="noreferrer noopener" target="_blank">
              Open original
            </a>
          ) : (
            <Link href={`/add?novel=${novel.id}`} className="btn btn-quiet">
              Add the next chapter
            </Link>
          )}
        </nav>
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
      {open === "wiki" && <WikiDialog novelId={novel.id} terms={terms} start={lookUp} onTerm={replaceTerm} onClose={close} />}
    </div>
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
