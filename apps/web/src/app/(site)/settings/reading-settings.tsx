"use client";

import { applyTheme, SHOW_CHINESE, useStoredFlag, useTheme, type Theme } from "@/lib/prefs";

const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "sepia", label: "Sepia" },
  { value: "dark", label: "Dark" },
];

/** Reading: theme and show the Chinese. Each takes effect at once. */
export function ReadingSettings() {
  const theme = useTheme();
  const [showChinese, setShowChinese] = useStoredFlag(SHOW_CHINESE, false);

  return (
    <div>
      <div className="setting">
        <span id="theme-label">Theme</span>
        <div className="segmented" role="group" aria-labelledby="theme-label">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={theme === t.value}
              onClick={() => applyTheme(t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="setting">
        <span id="chinese-label">Show the Chinese under each paragraph</span>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={showChinese}
          aria-labelledby="chinese-label"
          onClick={() => setShowChinese(!showChinese)}
        />
      </div>
    </div>
  );
}
