"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { COVER_TYPES, uploadCover } from "@/lib/cover";

export function NewNovelForm() {
  const router = useRouter();
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(form: FormData) {
    const title = String(form.get("title") ?? "").trim();
    if (!title) return setError({ field: "title", message: "Enter a title." });
    setError(null);
    setBusy(true);
    const res = await fetch("/api/novels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        originalTitle: String(form.get("originalTitle") ?? ""),
        description: String(form.get("description") ?? ""),
      }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (!res?.ok || !body?.id) {
      setError({ field: body?.field, message: body?.error ?? "The novel wasn't added. Check your connection and try again." });
      setBusy(false);
      return;
    }
    const file = form.get("cover");
    if (file instanceof File && file.size > 0 && (await uploadCover(body.id, file))) {
      // The novel exists now; the Details tab is where the cover can be tried again.
      router.push(`/novels/${body.id}/details`);
      return;
    }
    router.push(`/novels/${body.id}`);
  }

  const titleError = error?.field === "title" ? error.message : null;
  return (
    <form
      onSubmit={(e) => {
        // Not `action`: that would hold back the busy state until the request ends, allowing a second click.
        e.preventDefault();
        void submit(new FormData(e.currentTarget));
      }} className="stack card" noValidate>
      <div className="field">
        <label htmlFor="title">English title</label>
        <input
          id="title"
          name="title"
          className="input"
          aria-invalid={titleError ? true : undefined}
          aria-describedby={titleError ? "title-error title-hint" : "title-hint"}
        />
        <p id="title-hint" className="hint">
          A working title is fine; you can change it later.
        </p>
        {titleError && (
          <p id="title-error" className="field-error">
            {titleError}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="originalTitle">Chinese title</label>
        <input id="originalTitle" name="originalTitle" lang="zh" className="input" />
        <p className="hint">Shown under the title on the novel’s page, and on the book spine when there is no cover.</p>
      </div>
      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea id="description" name="description" className="input" />
        <p className="hint">What the story is about. Shown on the novel’s page.</p>
      </div>
      <div className="field">
        <label htmlFor="cover">Cover picture (optional)</label>
        <input id="cover" name="cover" type="file" accept={COVER_TYPES} className="input" />
        <p className="hint">Trimmed to a book shape.</p>
      </div>

      {error && !titleError && (
        <div className="notice notice-danger" role="alert">
          <TriangleAlert className="icon" aria-hidden />
          <p>{error.message}</p>
        </div>
      )}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Adding the novel" : "Add novel"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => router.back()}>
          Cancel
        </button>
      </div>
    </form>
  );
}
