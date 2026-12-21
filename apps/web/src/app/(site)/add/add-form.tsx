"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { chineseShare, LIMITS, parsePastedChapter } from "@nt/shared";

type Props = {
  novels: { id: string; title: string }[];
  preselected?: string;
  left: { standard: number; high: number };
  /** The next-chapter link of a saved chapter, fetched as the page opens. */
  startUrl?: string;
};

type Errors = Partial<Record<"url" | "text" | "form", string>>;

/** Checks done in the browser too, so mistakes show before anything is sent. */
function checkText(text: string): string | undefined {
  const { paragraphs } = parsePastedChapter(text);
  const all = paragraphs.map((p) => p.text).join("");
  if (paragraphs.length === 0) return "Paste a chapter link or the chapter text.";
  if (all.length > LIMITS.maxChapterChars) return "This chapter is over 30,000 characters. Split it into two chapters.";
  if (chineseShare(all) < 0.5) return "This doesn't look like Chinese text.";
}

export function AddChapterForm({ novels, preselected, left, startUrl }: Props) {
  const router = useRouter();
  const [novelId, setNovelId] = useState(preselected ?? novels[0]?.id ?? "");
  const [quality, setQuality] = useState<"standard" | "high">("standard");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  // Two ways in: a link (the site is read for the text and title) or pasted text.
  const [mode, setMode] = useState<"link" | "text" | "many">("link");
  // Several chapters: follow "next chapter" links from one link, or take a list of links.
  const [manyKind, setManyKind] = useState<"follow" | "list">("follow");
  const [count, setCount] = useState("5");
  const [list, setList] = useState("");
  const [link, setLink] = useState(startUrl ?? "");
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  // Coming from "Get next chapter" there is nothing to fill in: only the form's own screen is skipped.
  const [manual, setManual] = useState(!startUrl);

  /** Read the page behind the link. Returns null after showing why not, or after opening a chapter already saved. */
  async function getChapter() {
    const res = await fetch("/api/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ novelId, url: link.trim() }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (res?.ok && body.chapterId) return void router.push(`/read/${body.chapterId}`);
    if (!res?.ok) {
      const why = body?.error ?? "That page couldn't be fetched. Check your connection and try again.";
      return void setErrors({ url: `${why} You can paste the chapter text instead.` });
    }
    return { url: body.url as string, nextUrl: (body.nextUrl ?? null) as string | null, text: body.text as string, title: (body.title ?? "") as string };
  }

  async function submitMany() {
    const web = /^https?:\/\/\S+$/;
    const body =
      manyKind === "follow"
        ? { novelId, quality, startUrl: link.trim(), count: Number(count) }
        : { novelId, quality, urls: list.split(/\s+/).filter(Boolean) };
    if (manyKind === "follow") {
      if (!web.test(link.trim())) return setErrors({ url: "Paste the link of the first chapter." });
      if (!Number.isInteger(body.count) || body.count! < 2 || body.count! > 50) return setErrors({ url: "Choose from 2 to 50 chapters." });
    } else if (!body.urls || body.urls.length === 0 || body.urls.length > 50 || !body.urls.every((u) => web.test(u))) {
      return setErrors({ url: "Paste from 1 to 50 chapter links, one on each line." });
    }
    setBusy(true);
    const res = await fetch("/api/batches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const reply = await res?.json().catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      return setErrors({ url: reply?.error ?? "That didn't go through. Check your connection and try again." });
    }
    // The novel page shows how the chapters are coming in.
    router.push(`/novels/${novelId}`);
  }

  async function submit() {
    setErrors({});
    if (mode === "many") return submitMany();
    let send: { text: string; title: string; url: string; nextUrl: string | null };
    if (mode === "link") {
      if (!/^https?:\/\/\S+$/.test(link.trim())) return setErrors({ url: "Paste the chapter's web address." });
      setBusy(true);
      const got = await getChapter();
      if (!got) return setBusy(false);
      send = got;
    } else {
      const textError = checkText(text);
      if (textError) return setErrors({ text: textError });
      setBusy(true);
      // A link typed here is only kept as the chapter's source.
      send = { text, title, url: link.trim(), nextUrl: null };
    }
    const found = checkText(send.text);
    if (found) {
      setErrors(mode === "link" ? { url: found } : { text: found });
      return setBusy(false);
    }

    try {
      const res = await fetch("/api/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          novelId,
          text: send.text,
          title: send.title.trim() || undefined,
          quality,
          url: /^https?:\/\/\S+$/.test(send.url) ? send.url : undefined,
          nextUrl: send.nextUrl ?? undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw Object.assign(new Error(body.error), { field: body.field === "text" ? "text" : "form" });
      // Straight to the reader, where the story appears part by part.
      router.push(`/read/${body.chapterId}`);
    } catch (e) {
      const err = e as Error & { field?: keyof Errors };
      const message = err.field ? err.message : "The chapter wasn't added. Check your connection and try again.";
      setErrors({ [err.field ?? "form"]: message || "The chapter wasn't added. Try again." });
      setBusy(false);
    }
  }

  const fieldProps = (name: keyof Errors) =>
    errors[name] ? { "aria-invalid": true as const, "aria-describedby": `${name}-error` } : {};
  const fieldError = (name: keyof Errors) =>
    errors[name] && (
      <p id={`${name}-error`} className="field-error">
        {errors[name]}
      </p>
    );
  // Coming from "Add the next chapter": the link is already known, so go straight to the translation.
  const started = useRef(false);
  useEffect(() => {
    if (!startUrl || started.current) return;
    started.current = true;
    void submit();
  });

  const requestsLeft = quality === "high" ? left.high : left.standard;

  if (!manual) {
    const problem = !busy ? (errors.url ?? errors.text ?? errors.form) : undefined;
    return (
      <div className="stack card">
        {problem ? (
          <>
            <div className="notice notice-danger" role="alert">
              <TriangleAlert className="icon" aria-hidden />
              <p>{problem}</p>
            </div>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => void submit()}>
                Try again
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setManual(true)}>
                Fill it in myself
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => router.back()}>
                Back
              </button>
            </div>
          </>
        ) : (
          <p className="hint" role="status">
            Getting the next chapter and starting the translation&hellip;
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        // Not `action`: that would hold back the busy state until the request ends, allowing a second click.
        e.preventDefault();
        void submit();
      }} className="stack card" noValidate>
      <div className="field">
        <label htmlFor="novel">Novel</label>
        <select id="novel" className="input" value={novelId} onChange={(e) => setNovelId(e.target.value)}>
          {novels.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <span className="label" id="mode-label">
          Translate from
        </span>
        <div className="segmented" role="group" aria-labelledby="mode-label">
          {(["link", "text", "many"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setErrors({}); }}>
              {m === "link" ? "A link" : m === "text" ? "Pasted text" : "Several chapters"}
            </button>
          ))}
        </div>
      </div>

      {mode === "many" ? (
        <>
          <div className="field">
            <span className="label" id="many-label">
              Get the chapters from
            </span>
            <div className="segmented" role="group" aria-labelledby="many-label">
              {(["follow", "list"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={manyKind === k} onClick={() => { setManyKind(k); setErrors({}); }}>
                  {k === "follow" ? "One start link" : "A list of links"}
                </button>
              ))}
            </div>
          </div>
          {manyKind === "follow" ? (
            <>
              <div className="field">
                <label htmlFor="url">Link of the first chapter</label>
                <input id="url" type="url" className="input" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} {...fieldProps("url")} />
                {fieldError("url")}
              </div>
              <div className="field">
                <label htmlFor="count">How many chapters</label>
                <input id="count" type="number" min={2} max={50} className="input" value={count} onChange={(e) => setCount(e.target.value)} />
                <p className="hint">Each page&rsquo;s &ldquo;next chapter&rdquo; link is followed. It stops early if a page has none.</p>
              </div>
            </>
          ) : (
            <div className="field">
              <label htmlFor="urls">Chapter links, one on each line</label>
              <textarea id="urls" className="input" placeholder="https://" value={list} onChange={(e) => setList(e.target.value)} {...fieldProps("url")} />
              {fieldError("url")}
              <p className="hint">Up to 50 links. A link that can&rsquo;t be fetched is skipped.</p>
            </div>
          )}
          <p className="hint">Needs the worker to be running. Your computer fetches the pages a few seconds apart, then translates each chapter.</p>
        </>
      ) : mode === "link" ? (
        <div className="field">
          <label htmlFor="url">Chapter link</label>
          <input id="url" type="url" className="input" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} {...fieldProps("url")} />
          {fieldError("url")}
          <p className="hint">The text and the chapter title are fetched for you.</p>
        </div>
      ) : (
        <>
          <div className="field">
            <label htmlFor="title">Chapter title (optional)</label>
            <input id="title" lang="zh" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="text">Chinese text</label>
            <textarea id="text" name="text" lang="zh" className="input" value={text} onChange={(e) => setText(e.target.value)} {...fieldProps("text")} aria-describedby={errors.text ? "text-error text-hint" : "text-hint"} />
            <p id="text-hint" className="hint">
              If the title box is empty, the first line is used as the title.
            </p>
            {fieldError("text")}
          </div>
          <div className="field">
            <label htmlFor="source">Chapter link (optional)</label>
            <input id="source" type="url" className="input" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
            <p className="hint">Only saved, so you can open the original page later.</p>
          </div>
        </>
      )}

      <div className="field">
        <span className="label" id="quality-label">
          Quality
        </span>
        <div className="segmented" role="group" aria-labelledby="quality-label">
          {(["standard", "high"] as const).map((q) => (
            <button key={q} type="button" aria-pressed={quality === q} onClick={() => setQuality(q)}>
              {q === "standard" ? "Standard" : "High"}
            </button>
          ))}
        </div>
        <p className="hint">
          {quality === "high" ? "High quality" : "Standard quality"} has {requestsLeft}{" "}
          {requestsLeft === 1 ? "request" : "requests"} left today.
        </p>
      </div>

      {errors.form && (
        <div className="notice notice-danger" role="alert">
          <TriangleAlert className="icon" aria-hidden />
          <p>{errors.form}</p>
        </div>
      )}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Adding the chapters" : mode === "many" ? "Translate chapters" : "Translate chapter"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => router.back()}>
          Cancel
        </button>
      </div>
    </form>
  );
}
