"use client";

// Reading choices kept on this device: how the chapter looks, and names to replace.
import { useMemo, useSyncExternalStore } from "react";

export const TYPEFACES = {
  literata: { label: "Literata", stack: "var(--font-read)" },
  hanken: { label: "Hanken Grotesk", stack: "var(--font-ui)" },
  segoe: { label: "Segoe UI", stack: '"Segoe UI", system-ui, sans-serif' },
  georgia: { label: "Georgia", stack: "Georgia, serif" },
} as const;

export type Display = {
  typeface: keyof typeof TYPEFACES;
  size: number;
  width: number;
  leading: number;
  gap: number;
  align: "left" | "justify";
  highlight: boolean;
};

export const DEFAULT_DISPLAY: Display = {
  typeface: "literata",
  size: 19,
  width: 660,
  leading: 1.75,
  gap: 1,
  align: "left",
  highlight: true,
};

export type NameRule = { find: string; replace: string };

const CHANGE = "reader-tools-change";
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
};

/** A JSON value in localStorage. The server renders the fallback. */
function useStored<T>(key: string, fallback: T) {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );
  const value = useMemo(() => {
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }, [raw, fallback]);
  const save = (next: T) => {
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE));
  };
  return [value, save] as const;
}

export const useDisplay = () => useStored<Display>("reader.display", DEFAULT_DISPLAY);

const NO_RULES: NameRule[] = [];
export const useNameRules = (novelId: string) => useStored<NameRule[]>(`reader.names.${novelId}`, NO_RULES);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A regular expression matching any of the words, longest first; null when there are none. */
export function anyOf(words: string[]) {
  const sorted = [...new Set(words.filter(Boolean))].sort((a, b) => b.length - a.length);
  return sorted.length ? new RegExp(`(${sorted.map(escape).join("|")})`, "g") : null;
}

/** Apply every rule in one pass, so one rule's result is never changed again by another. */
export function renameWith(rules: NameRule[]) {
  const pattern = anyOf(rules.map((r) => r.find));
  const to = new Map(rules.map((r) => [r.find, r.replace]));
  return (text: string) => (pattern ? text.replace(pattern, (found) => to.get(found) ?? found) : text);
}
