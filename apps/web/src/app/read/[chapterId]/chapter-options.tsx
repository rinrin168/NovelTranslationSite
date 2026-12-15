"use client";

import { useRef, useState } from "react";
import { MoreVertical, TriangleAlert } from "lucide-react";

type Props = { chapterId: string; originalText: string; sourceUrl: string | null; busyTranslating: boolean };

/** Fix the Chinese or the chapter link and translate the chapter again, at either quality. */
export function ChapterOptions({ chapterId, originalText, sourceUrl, busyTranslating }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Two ways to translate again: read the link again, or use the text as fixed here.
  const [mode, setMode] = useState<"link" | "text">(sourceUrl ? "link" : "text");
  const [quality, setQuality] = useState<"standard" | "high">("standard");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(form: FormData) {
    setSending(true);
    setError(null);
    const res = await fetch(`/api/chapters/${chapterId}/retranslate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        mode === "link"
          ? { source: "link", url: String(form.get("url") ?? "").trim(), quality }
          : { source: "text", text: String(form.get("text") ?? ""), url: String(form.get("source") ?? "").trim(), quality },
      ),
    }).catch(() => null);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      setError(body?.error ?? "That didn't go through. Check your connection and try again.");
      setSending(false);
      return;
    }
    window.location.reload();
  }

  return (
    <>
      <button type="button" className="btn btn-icon" aria-label="Fix or translate again" onClick={() => dialog.current?.showModal()}>
        <MoreVertical className="icon" aria-hidden />
      </button>
      <dialog ref={dialog} className="panel" aria-labelledby="options-title">
        <h2 id="options-title">Translate again</h2>
        <form
          className="stack mt-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void send(new FormData(e.currentTarget));
          }}
        >
          <div className="field">
            <span className="label" id="again-mode">
              Translate from
            </span>
            <div className="segmented" role="group" aria-labelledby="again-mode">
              {(["link", "text"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setError(null); }}>
                  {m === "link" ? "The link" : "Text"}
                </button>
              ))}
            </div>
          </div>
          {mode === "link" ? (
            <div className="field">
              <label htmlFor="source-url">Chapter link</label>
              <input id="source-url" name="url" type="url" className="input" placeholder="https://" defaultValue={sourceUrl ?? ""} aria-describedby="url-hint" />
              <p id="url-hint" className="hint">
                The page is read again, so the Chinese text, the title and the &ldquo;next chapter&rdquo; link are replaced.
              </p>
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="original">Chinese text</label>
                <textarea id="original" name="text" lang="zh" className="input" defaultValue={originalText} aria-describedby="original-hint" />
                <p id="original-hint" className="hint">
                  Fix any mistakes first. The title is the first line.
                </p>
              </div>
              <div className="field">
                <label htmlFor="source-link">Chapter link (optional)</label>
                <input id="source-link" name="source" type="url" className="input" placeholder="https://" defaultValue={sourceUrl ?? ""} aria-describedby="source-hint" />
                <p id="source-hint" className="hint">
                  Only saved. Changing it removes the saved &ldquo;next chapter&rdquo; link.
                </p>
              </div>
            </>
          )}
          <div className="field">
            <span className="label" id="again-quality">
              Quality
            </span>
            <div className="segmented" role="group" aria-labelledby="again-quality">
              {(["standard", "high"] as const).map((q) => (
                <button key={q} type="button" aria-pressed={quality === q} onClick={() => setQuality(q)}>
                  {q === "standard" ? "Standard" : "High"}
                </button>
              ))}
            </div>
            <p className="hint">High is more accurate but has far fewer free requests each day.</p>
          </div>
          {busyTranslating && <p className="muted">Wait for this translation to finish first.</p>}
          {error && (
            <div className="notice notice-danger" role="alert">
              <TriangleAlert className="icon" aria-hidden />
              <p>{error}</p>
            </div>
          )}
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={sending || busyTranslating}>
              {sending ? "Sending" : "Translate again"}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
