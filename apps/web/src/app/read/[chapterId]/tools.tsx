"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDownUp, Minus, Plus, Search, Trash2 } from "lucide-react";
import { Modal } from "@/components/modal";
import { HIDE_SPOILERS, useStoredFlag } from "@/lib/prefs";
import { DEFAULT_DISPLAY, TYPEFACES, type Display, type NameRule } from "@/lib/reader-tools";
import type { TermView } from "@/lib/views";

function Stepper({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
}) {
  // Rounding keeps 1.75 + 0.1 from becoming 1.8500000000000001.
  const move = (by: number) => onChange(Math.round(Math.min(max, Math.max(min, value + by)) * 100) / 100);
  return (
    <div className="tool-row">
      <span>{label}</span>
      <div className="stepper">
        <button
          type="button"
          className="btn btn-icon"
          aria-label={`Less ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => move(-step)}
        >
          <Minus className="icon" aria-hidden />
        </button>
        <output aria-live="polite">{value}</output>
        <button
          type="button"
          className="btn btn-icon"
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => move(step)}
        >
          <Plus className="icon" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function DisplayDialog({
  current,
  onSave,
  onClose,
}: {
  current: Display;
  onSave: (d: Display) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(current);
  const set = (change: Partial<Display>) => setDraft((d) => ({ ...d, ...change }));
  return (
    <Modal
      title="Display settings"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setDraft(DEFAULT_DISPLAY)}>
            Reset
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <div className="tool-row">
        <label htmlFor="typeface">Typeface</label>
        <select
          id="typeface"
          className="input"
          value={draft.typeface}
          onChange={(e) => set({ typeface: e.target.value as Display["typeface"] })}
        >
          {Object.entries(TYPEFACES).map(([key, face]) => (
            <option key={key} value={key}>
              {face.label}
            </option>
          ))}
        </select>
      </div>
      <Stepper label="Font size" value={draft.size} min={14} max={32} step={1} onChange={(size) => set({ size })} />
      <Stepper label="Width" value={draft.width} min={480} max={1100} step={60} onChange={(width) => set({ width })} />
      <Stepper
        label="Line height"
        value={draft.leading}
        min={1.35}
        max={2.35}
        step={0.1}
        onChange={(leading) => set({ leading })}
      />
      <Stepper label="Paragraph gap" value={draft.gap} min={0.5} max={3} step={0.25} onChange={(gap) => set({ gap })} />
      <div className="tool-row">
        <span id="align-label">Alignment</span>
        <div className="segmented" role="group" aria-labelledby="align-label">
          {(["left", "justify"] as const).map((align) => (
            <button key={align} type="button" aria-pressed={draft.align === align} onClick={() => set({ align })}>
              {align === "left" ? "Left" : "Justify"}
            </button>
          ))}
        </div>
      </div>
      <div className="tool-row">
        <span id="highlight-label">Highlight character names</span>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={draft.highlight}
          aria-labelledby="highlight-label"
          onClick={() => set({ highlight: !draft.highlight })}
        />
      </div>
    </Modal>
  );
}

export type ChapterLink = { id: string; position: number; title: string | null };

export function ChaptersDialog({
  chapters,
  currentId,
  onClose,
}: {
  chapters: ChapterLink[];
  currentId: string;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [newestFirst, setNewestFirst] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const at = chapters.findIndex((c) => c.id === currentId) + 1;
  const q = query.trim().toLowerCase();
  const shown = chapters.filter((c) => !q || `${c.position} ${c.title ?? ""}`.toLowerCase().includes(q));
  if (newestFirst) shown.reverse();

  useEffect(() => {
    list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <Modal
      title="Chapters"
      onClose={onClose}
      extra={
        <>
          <span className="pill">
            {at} / {chapters.length} · {Math.round((at / Math.max(1, chapters.length)) * 100)}%
          </span>
          <button type="button" className="btn btn-quiet" onClick={() => setNewestFirst(!newestFirst)}>
            <ArrowDownUp className="icon" aria-hidden />
            {newestFirst ? "Newest first" : "Oldest first"}
          </button>
        </>
      }
    >
      <SearchBox label="Filter chapters" value={query} onChange={setQuery} />
      {shown.length === 0 ? (
        <p className="muted">No chapters match.</p>
      ) : (
        <ul ref={list} className="toc">
          {shown.map((c) => (
            <li key={c.id}>
              <Link href={`/read/${c.id}`} aria-current={c.id === currentId ? "page" : undefined} onClick={onClose}>
                <span className="number">{c.position}</span>
                <span>{c.title ?? `Chapter ${c.position}`}</span>
                {c.id === currentId && <span className="pill">Current</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="tool-search">
      <Search className="icon" aria-hidden />
      <input
        type="search"
        className="input"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Save one change to a glossary term. Returns the saved term, or null when it failed. */
async function saveTerm(
  novelId: string,
  termId: string,
  change: { englishTerm?: string; notes?: string },
): Promise<TermView | null> {
  const res = await fetch(`/api/novels/${novelId}/glossary`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ termId, ...change }),
  }).catch(() => null);
  return res?.ok ? res.json() : null;
}

export function NamesDialog({
  novelId,
  rules,
  terms,
  onRules,
  onTerm,
  onClose,
}: {
  novelId: string;
  rules: NameRule[];
  terms: TermView[];
  onRules: (rules: NameRule[]) => void;
  onTerm: (term: TermView) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  // A rule changes what you see. Changing the matching glossary name too makes new chapters use it.
  async function retarget(from: string, to: string) {
    const term = terms.find((t) => t.english.toLowerCase() === from.toLowerCase());
    if (!term) return;
    const saved = await saveTerm(novelId, term.id, { englishTerm: to });
    if (saved) onTerm(saved);
    else setError("The name is changed here, but new chapters will not use it yet. Check your connection and add it again.");
  }

  function add(form: HTMLFormElement) {
    const data = new FormData(form);
    const find = String(data.get("find") ?? "").trim();
    const replace = String(data.get("replace") ?? "").trim();
    if (!find || !replace) return setError("Fill in both boxes.");
    setError(null);
    onRules([...rules.filter((r) => r.find !== find), { find, replace }]);
    void retarget(find, replace);
    form.reset();
  }

  return (
    <Modal title="Edit names" onClose={onClose}>
      <form
        className="name-form"
        onSubmit={(e) => {
          e.preventDefault();
          add(e.currentTarget);
        }}
      >
        <input name="find" className="input" aria-label="Find name" placeholder="Find name" maxLength={80} />
        <input name="replace" className="input" aria-label="Replace with" placeholder="Replace with" maxLength={80} />
        <button type="submit" className="btn btn-primary btn-icon" aria-label="Add name change">
          <Plus className="icon" aria-hidden />
        </button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {rules.length === 0 ? (
        <p className="muted tool-empty">No name changes yet.</p>
      ) : (
        <ul className="list">
          {rules.map((rule) => (
            <li key={rule.find} className="list-row">
              <span className="list-main">
                {rule.find} → <strong>{rule.replace}</strong>
              </span>
              <button
                type="button"
                className="btn btn-icon"
                aria-label={`Remove the change from ${rule.find}`}
                onClick={() => {
                  onRules(rules.filter((r) => r.find !== rule.find));
                  void retarget(rule.replace, rule.find);
                }}
              >
                <Trash2 className="icon" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

const GROUPS = [
  { kind: "character", label: "Characters" },
  { kind: "power", label: "Power system" },
  { kind: "place", label: "Places" },
  { kind: "group", label: "Groups" },
  { kind: "item", label: "Items" },
  { kind: "title", label: "Titles" },
  { kind: "term", label: "Terms and skills" },
] as const;

/** The wiki as a reader at this chapter would know it: later names hidden, descriptions as they stood then. */
function asOf(terms: TermView[], position: number): TermView[] {
  return terms
    .filter((t) => t.firstPosition === null || t.firstPosition <= position)
    .map((t) => {
      if (t.history.length === 0) return t;
      const known = t.history.filter((h) => h.position <= position).at(-1);
      return { ...t, notes: known?.notes ?? null };
    });
}

export function WikiDialog({
  novelId,
  terms: allTerms,
  position,
  start,
  onTerm,
  onClose,
}: {
  novelId: string;
  terms: TermView[];
  /** The chapter being read. */
  position: number;
  start: string;
  onTerm: (term: TermView) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(start);
  const [hide, setHide] = useStoredFlag(HIDE_SPOILERS, true);
  const terms = hide ? asOf(allTerms, position) : allTerms;
  const hidden = allTerms.length - terms.length;
  const q = query.trim().toLowerCase();
  const shown = terms.filter((t) => !q || `${t.english} ${t.source} ${t.notes ?? ""}`.toLowerCase().includes(q));
  return (
    <Modal title="Lore wiki" onClose={onClose}>
      <SearchBox label="Search characters, titles and terms" value={query} onChange={setQuery} />
      <div className="spoiler-row">
        <span id="spoiler-label">
          Hide what this chapter hasn&rsquo;t reached yet{hide && hidden > 0 ? ` (${hidden} hidden)` : ""}
        </span>
        <button type="button" role="switch" className="switch" aria-checked={hide} aria-labelledby="spoiler-label" onClick={() => setHide(!hide)} />
      </div>
      {terms.length === 0 ? (
        <p className="muted tool-empty">Nothing here yet. Characters, places and how things work are added as each chapter is translated.</p>
      ) : shown.length === 0 ? (
        <p className="muted tool-empty">Nothing matches.</p>
      ) : (
        GROUPS.map(({ kind, label }) => {
          const group = shown.filter((t) => t.kind === kind);
          if (group.length === 0) return null;
          return (
            <section key={kind} aria-label={label}>
              <h3 className="kicker">{label}</h3>
              <ul className="wiki">
                {group.map((t) => (
                  <WikiCard key={t.id} novelId={novelId} term={t} onTerm={onTerm} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </Modal>
  );
}

function WikiCard({ novelId, term, onTerm }: { novelId: string; term: TermView; onTerm: (term: TermView) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(term.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const saved = await saveTerm(novelId, term.id, { notes: draft.trim() });
    if (!saved) return setError("That didn't save. Check your connection and try again.");
    setError(null);
    setEditing(false);
    onTerm(saved);
  }

  return (
    <li className="wiki-card">
      <div className="wiki-name">
        <strong>{term.english}</strong>
        <span lang="zh">{term.source}</span>
      </div>
      {editing ? (
        <>
          <textarea
            className="input"
            aria-label={`About ${term.english}`}
            value={draft}
            maxLength={1000}
            onChange={(e) => setDraft(e.target.value)}
          />
          {error && <p className="field-error">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary" onClick={save}>
              Save
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted small">{term.notes || "No description yet."}</p>
          <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}>
            {term.notes ? "Edit" : "Add description"}
          </button>
        </>
      )}
    </li>
  );
}
