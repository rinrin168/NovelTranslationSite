"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, Info, TriangleAlert } from "lucide-react";

export type BatchState = { id: string; status: "queued" | "running" | "done" | "failed"; added: number; total: number; message: string | null };

/** How chapters added in one go are coming in. Updates itself and refreshes the chapter list as they arrive. */
export function BatchProgress({ initial }: { initial: BatchState }) {
  const router = useRouter();
  const [batch, setBatch] = useState(initial);
  const working = batch.status === "queued" || batch.status === "running";

  useEffect(() => {
    if (!working) return;
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/batches/${batch.id}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
      if (!res?.ok) return setBatch({ ...batch }); // Try again on the next tick.
      const next: BatchState = await res.json();
      if (next.added !== batch.added || next.status !== batch.status) router.refresh();
      setBatch(next);
    }, 3000);
    return () => clearTimeout(timer);
  }, [batch, working, router]);

  const Icon = batch.status === "failed" ? TriangleAlert : batch.status === "done" ? CheckCircle2 : Info;
  return (
    <div className={`notice${batch.status === "failed" ? " notice-danger" : ""}`} role="status">
      <Icon className="icon" aria-hidden />
      <div className="stack">
        {batch.status === "queued" && <p>Waiting for your computer to start adding {batch.total} chapters. Start the worker if it isn&rsquo;t running.</p>}
        {batch.status === "running" && (
          <p>
            Adding chapters: {batch.added} of {batch.total}. Each is translated as it arrives.
          </p>
        )}
        {batch.status === "done" && (
          <p>
            Added {batch.added} {batch.added === 1 ? "chapter" : "chapters"}. {batch.message ?? ""}
          </p>
        )}
        {batch.status === "failed" && <p>{batch.message ?? "The chapters couldn't be added."}</p>}
      </div>
    </div>
  );
}
