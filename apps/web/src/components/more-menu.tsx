"use client";

import { MoreVertical, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  kind: "novel" | "chapter";
  id: string;
  name: string;
  /** Where to go once it is deleted. Without it, the page you are on is read again. */
  after?: string;
  /** Other choices, listed above Delete. */
  children?: (close: () => void) => React.ReactNode;
};

/** The three dots on a novel or a chapter: its choices, and Delete, which always asks first. */
export function MoreMenu({ kind, id, name, after, children }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  const close = () => {
    setOpen(false);
    setAsking(false);
    setError(null);
  };

  async function remove() {
    setDeleting(true);
    setError(null);
    const res = await fetch(`/api/${kind}s/${id}`, { method: "DELETE" }).catch(() => null);
    setDeleting(false);
    if (!res?.ok) {
      setError(`The ${kind} wasn't deleted. Check your connection and try again.`);
      return;
    }
    close();
    if (after) router.push(after);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn btn-icon more" aria-label={`Options for ${name}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <MoreVertical className="icon" aria-hidden />
      </button>
      {open &&
        // In the body, so it does not take the colours of the card the button sits on.
        createPortal(
          <dialog ref={dialog} className="panel more-panel" aria-label={name} onClose={close}>
            <h2>{asking ? `Delete this ${kind}?` : name}</h2>
            {asking && (
              <p className="mt-3">
                {kind === "novel"
                  ? "Its chapters, bookmarks and glossary will be deleted."
                  : "Its text and bookmarks will be deleted, and the chapters after it move up a number."}{" "}
                This can&rsquo;t be undone.
              </p>
            )}
            {error && (
              <div className="notice notice-danger mt-4" role="alert">
                <TriangleAlert className="icon" aria-hidden />
                <p>{error}</p>
              </div>
            )}
            <div className="more-actions">
              {!asking && children?.(close)}
              <button type="button" className="btn btn-danger" disabled={deleting} onClick={() => (asking ? void remove() : setAsking(true))}>
                {deleting ? "Deleting" : `Delete ${kind}`}
              </button>
              <button type="button" className="btn btn-quiet" onClick={close}>
                Cancel
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
