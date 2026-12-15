"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Plus, UserRound } from "lucide-react";
import { Modal } from "@/components/modal";
import { COVER_TYPES, uploadPicture } from "@/lib/cover";

export type CharacterCard = { id: string; name: string; background: string | null; picture: string | null };

/** The people in this novel: a picture and name each, with their background one click away. */
export function Characters({ novelId, characters, suggestions, fromWiki }: {
  novelId: string;
  characters: CharacterCard[];
  suggestions: string[];
  /** Characters the lore wiki knows about, with what it says. */
  fromWiki: { name: string; background: string }[];
}) {
  const router = useRouter();
  const [adding, setAdding] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const have = new Set(characters.map((c) => c.name.trim().toLowerCase()));
  const waiting = fromWiki.filter((w) => !have.has(w.name.trim().toLowerCase()));

  async function addFromWiki(w: { name: string; background: string }) {
    setAdding(w.name);
    setAddError(null);
    const res = await fetch(`/api/novels/${novelId}/characters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: w.name, background: w.background }),
    }).catch(() => null);
    setAdding(null);
    if (!res?.ok) return setAddError("That didn't work. Check your connection and try again.");
    router.refresh();
  }

  const [open, setOpen] = useState<{ id: string | null; editing: boolean } | null>(null);
  const selected = characters.find((c) => c.id === open?.id) ?? null;
  const close = () => setOpen(null);

  return (
    <section className="characters" aria-labelledby="characters-title">
      <div className="characters-head">
        <h2 id="characters-title">
          Characters{characters.length > 0 && <span className="muted"> · {characters.length}</span>}
        </h2>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen({ id: null, editing: true })}>
          <Plus className="icon" aria-hidden />
          Add character
        </button>
      </div>
      {characters.length === 0 ? (
        <p className="muted">No characters yet. Add one to remember who is who.</p>
      ) : (
        <ul className="cast">
          {characters.map((c) => (
            <li key={c.id}>
              <button type="button" className="person" onClick={() => setOpen({ id: c.id, editing: false })}>
                <Portrait picture={c.picture} />
                <strong>{c.name}</strong>
                {c.background && <span className="muted small">{c.background}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {waiting.length > 0 && (
        <div className="wiki-offer">
          <h3 className="kicker">In the lore wiki, not added yet</h3>
          <ul className="stack">
            {waiting.map((w) => (
              <li key={w.name} className="wiki-offer-row">
                <span>
                  <strong>{w.name}</strong>
                  {w.background && <span className="muted small block">{w.background}</span>}
                </span>
                <button type="button" className="btn btn-secondary" disabled={adding === w.name} onClick={() => void addFromWiki(w)}>
                  {adding === w.name ? "Adding" : "Add"}
                </button>
              </li>
            ))}
          </ul>
          {addError && <p className="field-error" role="alert">{addError}</p>}
        </div>
      )}

      {open && !open.editing && selected && (
        <Modal title={selected.name} wide onClose={close}>
          <div className="person-detail">
            <div className="person-side">
              <Portrait picture={selected.picture} />
              <button type="button" className="btn btn-secondary" onClick={() => setOpen({ id: selected.id, editing: true })}>
                <Pencil className="icon" aria-hidden />
                Edit
              </button>
            </div>
            <Background text={selected.background} />
          </div>
        </Modal>
      )}
      {open?.editing && (
        <CharacterForm novelId={novelId} character={selected} suggestions={suggestions} onClose={close} />
      )}
    </section>
  );
}

function Portrait({ picture }: { picture: string | null }) {
  return (
    <span className="portrait" aria-hidden="true">
      {picture ? (
        // A small private picture served by our own API, so next/image adds nothing.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt="" loading="lazy" />
      ) : (
        <UserRound className="icon" />
      )}
    </span>
  );
}

/** A line that opens with a short label, such as "Character Background : …", starts a section. */
const LABEL = /^([\p{L}][\p{L}' ]{2,32}?)\s*[:：]\s*(.*)$/u;

function Background({ text }: { text: string | null }) {
  if (!text) return <p className="muted">No background written yet.</p>;
  const sections: { title: string | null; lines: string[] }[] = [{ title: null, lines: [] }];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const found = LABEL.exec(line);
    if (found && found[1].split(" ").length <= 4) sections.push({ title: found[1], lines: found[2] ? [found[2]] : [] });
    else sections[sections.length - 1].lines.push(line);
  }
  return (
    <div className="person-text">
      {sections
        .filter((section) => section.title || section.lines.length)
        .map((section, i) => (
          <section key={i}>
            {section.title && <h3>{section.title}</h3>}
            {section.lines.map((line, j) => (
              <p key={j}>{line}</p>
            ))}
          </section>
        ))}
    </div>
  );
}

function CharacterForm({ novelId, character, suggestions, onClose }: {
  novelId: string;
  character: CharacterCard | null;
  suggestions: string[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Kept after the first save, so trying a failed picture again doesn't add the character twice.
  const [savedId, setSavedId] = useState(character?.id ?? null);

  async function save(form: FormData) {
    setBusy(true);
    setError(null);
    const res = await fetch(savedId ? `/api/characters/${savedId}` : `/api/novels/${novelId}/characters`, {
      method: savedId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: String(form.get("name") ?? ""), background: String(form.get("background") ?? "") }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      return setError(body?.error ?? "That didn't save. Check your connection and try again.");
    }
    setSavedId(body.id);
    const file = form.get("picture");
    if (file instanceof File && file.size > 0) {
      const problem = await uploadPicture(`/api/characters/${body.id}/image`, file);
      if (problem) {
        setBusy(false);
        router.refresh();
        return setError(problem);
      }
    }
    router.refresh();
    onClose();
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/characters/${savedId}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      setBusy(false);
      return setError("That didn't work. Check your connection and try again.");
    }
    router.refresh();
    onClose();
  }

  return (
    <Modal title={character ? "Edit character" : "Add character"} onClose={onClose}>
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save(new FormData(e.currentTarget));
        }}
      >
        <div className="field">
          <label htmlFor="character-name">Name</label>
          <input
            id="character-name"
            name="name"
            className="input"
            maxLength={80}
            defaultValue={character?.name ?? ""}
            list="character-names"
            autoComplete="off"
          />
          <datalist id="character-names">
            {suggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="character-picture">{character?.picture ? "New picture (optional)" : "Picture (optional)"}</label>
          <input id="character-picture" name="picture" type="file" className="input" accept={COVER_TYPES} />
        </div>
        <div className="field">
          <label htmlFor="character-background">Background</label>
          <textarea
            id="character-background"
            name="background"
            className="input"
            maxLength={2000}
            defaultValue={character?.background ?? ""}
          />
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving" : "Save character"}
          </button>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          {character &&
            (confirming ? (
              <button type="button" className="btn btn-secondary" onClick={remove} disabled={busy}>
                Yes, remove {character.name}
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
