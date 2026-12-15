"use client";

// Reading preferences kept on this device. (Saving them to the settings table so every
// device shares them is part of phase 4.)
import { useSyncExternalStore } from "react";

export type Theme = "light" | "sepia" | "dark";
export const SHOW_CHINESE = "reader.showChinese";
export const SHOW_PINYIN = "reader.showPinyin";
export const HIDE_SPOILERS = "reader.hideSpoilers";

const CHANGE = "prefs-change";
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
};
const notify = () => window.dispatchEvent(new Event(CHANGE));

/** True after the page has loaded in the browser; false while rendering on the server. */
export function useHydrated() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("theme", theme);
  notify();
}

const readTheme = (): Theme => {
  const t = document.documentElement.dataset.theme;
  return t === "sepia" || t === "dark" ? t : "light";
};

export function useTheme(): Theme | null {
  return useSyncExternalStore(subscribe, readTheme, () => null);
}

/** A boolean preference in localStorage. */
export function useStoredFlag(key: string, fallback: boolean) {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      const saved = localStorage.getItem(key);
      return saved === null ? fallback : saved === "1";
    },
    () => fallback,
  );
  const update = (next: boolean) => {
    localStorage.setItem(key, next ? "1" : "0");
    notify();
  };
  return [value, update] as const;
}
