"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Check, Download, Pencil, Plus, Upload } from "lucide-react";
import { Modal } from "@/components/modal";
import { KIND_LABELS } from "@nt/shared";
import type { TermView } from "@/lib/views";

const KINDS = KIND_LABELS;
const GENDERS = { unknown: "Not known", male: "Male", female: "Female", other: "Other" } as const;
const OFFLINE = "That didn't work. Check your connection and try again.";

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  return { ok: Boolean(res?.ok), data, error: (data?.error as string | undefined) ?? OFFLINE };
}

export function Glossary({ novelId, terms }: { novelId: string; terms: TermView[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [onlyNew, setOnlyNew] = useState(false);
  const [editing, setEditing] = useState<TermView | "new" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const api = `/api/novels/${novelId}/glossary`;

  const find = search.trim().toLowerCase();
  const unconfirmed = terms.filter((t) => !t.confirmed).length;
  const shown = terms.filter(
    (t) => (!onlyNew || !t.confirmed) && (!find || t.english.toLowerCase().includes(find) || t.source.includes(find)),
  );

  async function confirm(term: TermView) {
    const result = await send(api, "PATCH", { termId: term.id, confirmed: true });
    setMessage(result.ok ? null : result.error);
    router.refresh();
  }

  async function importFile(picked: File) {
    if (picked.size > 500_000) return setMessage("That file is too large for a glossary.");
    const result = await send(`${api}/import`, "POST", { csv: await picked.text() });
    if (!result.ok) return setMessage(result.error);
    const skipped: number[] = result.data.skipped;
    setMessage(
      `Imported ${result.data.imported}.${skipped.length ? ` Skipped line ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? " and others" : ""}.` : ""}`,
    );
    router.refresh();
  }

  return (
    <section className="glossary" aria-labelledby="glossary-title">
      <div className="characters-head">
        <h2 id="glossary-title">
          Glossary{terms.length > 0 && <span className="muted"> · {terms.length}</span>}
        </h2>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={() => setEditing("new")}>
            <Plus className="icon" aria-hidden />
            Add term
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => file.current?.click()}>
            <Upload className="icon" aria-hidden />
            Import CSV
          </button>
          {terms.length > 0 && (
            <a className="btn btn-quiet" href={`${api}/export`} download>
              <Download className="icon" aria-hidden />
              Export CSV
            </a>
          )}
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = "";
              if (picked) void importFile(picked);
            }}
          />
        </div>
      </div>

      {message && (
        <p className="notice notice-info" role="status">
          {message}
        </p>
      )}

      {terms.length === 0 ? (
        <p className="muted">No terms yet. They are collected as chapters are translated, or you can add them.</p>
      ) : (
        <>
          <div className="row">
            <input
              type="search"
              className="input grow"
              aria-label="Search the glossary"
              placeholder="Search Chinese or English"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button type="button" className="btn btn-quiet" aria-pressed={onlyNew} onClick={() => setOnlyNew(!onlyNew)}>
              Not confirmed ({unconfirmed})
            </button>
          </div>
          <ul className="list">
            {shown.map((t) => (
              <li key={t.id} className="term-row">
                <span lang="zh">{t.source}</span>
                <span className="list-main">
                  <strong>{t.english}</strong>
                  <span className="hint block">
                    {KINDS[t.kind]}
                    {t.kind === "character" && t.gender && t.gender !== "unknown" ? `, ${GENDERS[t.gender].toLowerCase()}` : ""}
                  </span>
                </span>
                {t.confirmed ? (
                  <span className="hint">Confirmed</span>
                ) : (
                  <button type="button" className="btn btn-quiet" aria-label={`Confirm ${t.english}`} onClick={() => void confirm(t)}>
                    <Check className="icon" aria-hidden />
                    Confirm
                  </button>
                )}
                <button type="button" className="btn btn-icon" aria-label={`Edit ${t.english}`} onClick={() => setEditing(t)}>
                  <Pencil className="icon" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="muted">Nothing matches.</p>}
          <p className="hint">Changes apply to chapters translated from now on.</p>
        </>
      )}

      {editing && <TermForm api={api} term={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function TermForm({ api, term, onClose }: { api: string; term: TermView | null; onClose: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<TermView["kind"]>(term?.kind ?? "character");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function finish(request: ReturnType<typeof send>) {
    setBusy(true);
    const result = await request;
    if (!result.ok) {
      setBusy(false);
      return setError(result.error);
    }
    router.refresh();
    onClose();
  }

  function save(form: FormData) {
    const values = {
      englishTerm: String(form.get("english") ?? ""),
      kind,
      gender: kind === "character" ? String(form.get("gender")) : null,
      notes: String(form.get("notes") ?? ""),
    };
    void finish(
      term
        ? send(api, "PATCH", { termId: term.id, confirmed: true, ...values })
        : send(api, "POST", { sourceTerm: String(form.get("source") ?? ""), ...values }),
    );
  }

  return (
    <Modal title={term ? `Edit ${term.english}` : "Add term"} onClose={onClose}>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save(new FormData(e.currentTarget));
        }}
      >
        <div className="field">
          <label htmlFor="term-source">Chinese</label>
          <input id="term-source" name="source" lang="zh" className="input" maxLength={80} defaultValue={term?.source} readOnly={Boolean(term)} />
        </div>
        <div className="field">
          <label htmlFor="term-english">English</label>
          <input id="term-english" name="english" className="input" maxLength={80} defaultValue={term?.english} />
        </div>
        <div className="field">
          <label htmlFor="term-kind">Type</label>
          <select id="term-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as TermView["kind"])}>
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {kind === "character" && (
          <div className="field">
            <label htmlFor="term-gender">Gender</label>
            <select id="term-gender" name="gender" className="input" defaultValue={term?.gender ?? "unknown"}>
              {Object.entries(GENDERS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label htmlFor="term-notes">Notes</label>
          <textarea id="term-notes" name="notes" className="input" maxLength={1000} defaultValue={term?.notes ?? ""} />
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving" : "Save term"}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          {term &&
            (confirming ? (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void finish(send(`/api/glossary/${term.id}`, "DELETE"))}>
                Yes, remove {term.english}
              </button>
            ) : (
              <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)}>
                Remove
              </button>
            ))}
        </div>
      </form>
    </Modal>
  );
}
