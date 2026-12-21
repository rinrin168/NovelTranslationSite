"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";

type Props = { id: string; title: string; originalTitle: string; styleNotes: string; description: string };

export function DetailsForm(props: Props) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);

  async function save(form: FormData) {
    setState("saving");
    setError(null);
    const res = await fetch(`/api/novels/${props.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: String(form.get("title") ?? ""),
        originalTitle: String(form.get("originalTitle") ?? ""),
        styleNotes: String(form.get("styleNotes") ?? ""),
        description: String(form.get("description") ?? ""),
      }),
    }).catch(() => null);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      setError({ field: body?.field, message: body?.error ?? "The details weren't saved. Check your connection and try again." });
      setState("idle");
      return;
    }
    setState("saved");
    router.refresh();
  }

  const titleError = error?.field === "title" ? error.message : null;
  return (
    <form
      onSubmit={(e) => {
        // Not `action`: that would hold back the busy state until the request ends, allowing a second click.
        e.preventDefault();
        void save(new FormData(e.currentTarget));
      }} className="stack" noValidate>
      <div className="field">
        <label htmlFor="title">English title</label>
        <input
          id="title"
          name="title"
          className="input"
          defaultValue={props.title}
          aria-invalid={titleError ? true : undefined}
          aria-describedby={titleError ? "title-error" : undefined}
        />
        {titleError && <p id="title-error" className="field-error">{titleError}</p>}
      </div>
      <div className="field">
        <label htmlFor="originalTitle">Chinese title</label>
        <input id="originalTitle" name="originalTitle" lang="zh" className="input" defaultValue={props.originalTitle} />
        <p className="hint">Shown under the title on the novel’s page, and on the book spine when there is no cover.</p>
      </div>
      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea id="description" name="description" className="input" defaultValue={props.description} />
        <p className="hint">What the story is about. Shown on the novel’s page.</p>
      </div>
      <div className="field">
        <label htmlFor="styleNotes">Style notes for the translator</label>
        <textarea
          id="styleNotes"
          name="styleNotes"
          className="input"
          defaultValue={props.styleNotes}
          aria-describedby="styleNotes-hint"
        />
        <p id="styleNotes-hint" className="hint">
          Used for every chapter from now on, for example &ldquo;Keep cultivation terms in pinyin.&rdquo;
        </p>
      </div>
      {error && !titleError && (
        <div className="notice notice-danger" role="alert">
          <TriangleAlert className="icon" aria-hidden />
          <p>{error.message}</p>
        </div>
      )}
      <div className="row">
        <button type="submit" className="btn btn-secondary" disabled={state === "saving"}>
          {state === "saving" ? "Saving" : "Save details"}
        </button>
        {state === "saved" && <p role="status" className="muted">Details saved.</p>}
      </div>
    </form>
  );
}

/** Delete, always followed by a confirmation dialog. */
export function DeleteNovel({ id, chapterCount }: { id: string; chapterCount: number }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setDeleting(true);
    setError(null);
    const res = await fetch(`/api/novels/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setDeleting(false);
      setError("The novel wasn't deleted. Check your connection and try again.");
      return;
    }
    router.push("/library?deleted=1");
    router.refresh();
  }

  const chapters = chapterCount === 1 ? "The chapter" : `All ${chapterCount} chapters`;
  return (
    <>
      <button type="button" className="btn btn-danger" onClick={() => dialog.current?.showModal()}>
        Delete novel
      </button>
      <dialog ref={dialog} className="panel" aria-labelledby="delete-title">
        <h2 id="delete-title">Delete this novel?</h2>
        <p className="mt-3">
          {chapterCount > 0 ? `${chapters} and the glossary will be deleted.` : "The glossary will be deleted."} This
          can&rsquo;t be undone.
        </p>
        {error && (
          <div className="notice notice-danger mt-4" role="alert">
            <TriangleAlert className="icon" aria-hidden />
            <p>{error}</p>
          </div>
        )}
        <div className="row">
          <button type="button" className="btn btn-danger" onClick={remove} disabled={deleting}>
            {deleting ? "Deleting" : "Delete novel"}
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
