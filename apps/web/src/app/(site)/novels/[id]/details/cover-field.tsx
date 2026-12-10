"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { COVER_TYPES, uploadCover } from "@/lib/cover";

type Props = { id: string; cover: string | null };

/** Choose or remove the cover. Saves at once. */
export function CoverField({ id, cover }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    const message = await work();
    setError(message);
    setBusy(false);
    if (!message) router.refresh();
  }

  const remove = async () => {
    const res = await fetch(`/api/novels/${id}/cover`, { method: "DELETE" }).catch(() => null);
    return res?.ok ? null : "The cover wasn't removed. Check your connection and try again.";
  };

  return (
    <div className="stack">
      <p id="cover-hint" className="hint" role="status">
        {busy ? "Saving the cover" : "Shown in your library. Pictures are trimmed to a book shape."}
      </p>
      <div className="row">
        <label className="btn btn-secondary btn-file" aria-disabled={busy || undefined}>
          {cover ? "Change cover" : "Choose cover"}
          <input
            type="file"
            accept={COVER_TYPES}
            className="sr-only"
            disabled={busy}
            aria-describedby="cover-hint"
            onChange={(e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              if (file) void run(() => uploadCover(id, file)).then(() => (input.value = ""));
            }}
          />
        </label>
        {cover && (
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void run(remove)}>
            Remove cover
          </button>
        )}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
