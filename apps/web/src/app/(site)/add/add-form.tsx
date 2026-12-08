"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { chineseShare, LIMITS, parsePastedChapter } from "@nt/shared";

type Props = {
  novels: { id: string; title: string }[];
  preselected?: string;
  left: { standard: number; high: number };
};

const NEW = "new";
type Errors = Partial<Record<"novel" | "title" | "text" | "form", string>>;

/** Checks done in the browser too, so mistakes show before anything is sent. */
function checkText(text: string): string | undefined {
  const { paragraphs } = parsePastedChapter(text);
  const all = paragraphs.map((p) => p.text).join("");
  if (paragraphs.length === 0) return "Paste the chapter text.";
  if (all.length > LIMITS.maxChapterChars) return "This chapter is over 30,000 characters. Split it into two chapters.";
  if (chineseShare(all) < 0.5) return "This doesn't look like Chinese text.";
}

export function AddChapterForm({ novels, preselected, left }: Props) {
  const router = useRouter();
  const [novelId, setNovelId] = useState(preselected ?? novels[0]?.id ?? NEW);
  const [quality, setQuality] = useState<"standard" | "high">("standard");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function submit(form: FormData) {
    const text = String(form.get("text") ?? "");
    const title = String(form.get("title") ?? "").trim();
    const found: Errors = {};
    if (novelId === NEW && !title) found.title = "Enter a title.";
    const textError = checkText(text);
    if (textError) found.text = textError;
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      let id = novelId;
      if (novelId === NEW) {
        const res = await fetch("/api/novels", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, originalTitle: String(form.get("originalTitle") ?? "") }),
        });
        const body = await res.json();
        if (!res.ok) throw Object.assign(new Error(body.error), { field: body.field === "title" ? "title" : "form" });
        id = body.id;
        setNovelId(id);
      }
      const res = await fetch("/api/chapters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ novelId: id, text, quality }),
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
  const requestsLeft = quality === "high" ? left.high : left.standard;

  return (
    <form action={submit} className="stack" noValidate>
      <div className="field">
        <label htmlFor="novel">Novel</label>
        <select id="novel" className="input" value={novelId} onChange={(e) => setNovelId(e.target.value)}>
          {novels.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title}
            </option>
          ))}
          <option value={NEW}>New novel</option>
        </select>
      </div>

      {novelId === NEW && (
        <>
          <div className="field">
            <label htmlFor="title">English title</label>
            <input id="title" name="title" className="input" {...fieldProps("title")} />
            <p className="hint">A working title is fine; you can change it later.</p>
            {fieldError("title")}
          </div>
          <div className="field">
            <label htmlFor="originalTitle">Chinese title</label>
            <input id="originalTitle" name="originalTitle" lang="zh" className="input" />
          </div>
        </>
      )}

      <div className="field">
        <label htmlFor="text">Chinese text</label>
        <textarea id="text" name="text" lang="zh" className="input" {...fieldProps("text")} aria-describedby={errors.text ? "text-error text-hint" : "text-hint"} />
        <p id="text-hint" className="hint">
          Put the chapter title on the first line.
        </p>
        {fieldError("text")}
      </div>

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
          {busy ? "Adding the chapter" : "Translate chapter"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => router.back()}>
          Cancel
        </button>
      </div>
    </form>
  );
}
