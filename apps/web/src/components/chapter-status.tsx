"use client";

import { useHydrated } from "@/lib/prefs";
import { formatTime } from "./states";
import { StatusLabel } from "./status-label";

/** StatusLabel with "Continues at 15:00" shown in the device's own time zone. */
export function ChapterStatus(props: { status: string; done?: number; total?: number; resumesAtIso?: string | null }) {
  const hydrated = useHydrated();
  const resumesAt = hydrated && props.resumesAtIso ? formatTime(props.resumesAtIso) : undefined;
  return <StatusLabel status={props.status} done={props.done} total={props.total} resumesAt={resumesAt} />;
}
