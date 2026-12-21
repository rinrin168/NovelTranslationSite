"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const STEP = 10;

/** Chapters saved by an import wait without a translation; this starts the next few. */
export function TranslateNext({ novelId, waiting }: { novelId: string; waiting: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = Math.min(STEP, waiting);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/novels/${novelId}/translate-next`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count }),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError("That didn\u2019t go through. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <button type="button" className="btn btn-secondary" onClick={() => void start()} disabled={busy}>
        {busy ? "Starting" : `Translate the next ${count} ${count === 1 ? "chapter" : "chapters"}`}
      </button>
      <p className="muted small">{waiting} not translated yet</p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
