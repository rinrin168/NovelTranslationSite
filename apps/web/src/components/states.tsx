"use client";

import { useEffect, useState } from "react";
import { useHydrated } from "@/lib/prefs";

/** Loading: nothing for 300 ms, then grey bars shaped like the content. No full-page spinner. */
export function DelayedSkeleton({ lines = 4, withSpine = false }: { lines?: number; withSpine?: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 300);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="stack" aria-hidden="true">
      {withSpine && <div className="skeleton spine" />}
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" style={{ width: i === lines - 1 ? "60%" : "100%" }} />
      ))}
    </div>
  );
}

/** A time in the reader's own time zone, such as 15:00. Shown once loaded, to match the device. */
export function LocalTime({ iso }: { iso: string }) {
  return <>{useHydrated() ? formatTime(iso) : ""}</>;
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
