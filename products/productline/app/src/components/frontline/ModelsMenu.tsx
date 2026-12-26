import { useEffect, useRef, useState } from "react";
import { NEW, type Models } from "@/lib/frontline-models";

const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

interface Props {
  models: Models;
  examples: string[];
  onPick: (at: string) => void;
  onFiles: (files: File[]) => void;
  onDelete: (id: string, name: string) => void;
}

/** One model in the menu: a button to open it, marked when it is open, and Delete for a kept one. */
function Entry({ name, at, open, changed, onPick, onDelete }: { name: string; at: string; open: boolean; changed?: number; onPick: (at: string) => void; onDelete?: () => void }) {
  return (
    <li className={open ? "is-open" : undefined}>
      <button type="button" className="menu__open" aria-current={open || undefined} onClick={() => onPick(at)}>
        {name}
        {changed !== undefined && <small>Changed {when(changed)}</small>}
      </button>
      {onDelete && <button type="button" className="menu__delete" aria-label={`Delete ${name}`} onClick={onDelete}>Delete</button>}
    </li>
  );
}

/**
 * The models menu (spec 082 FR-001): New model, Open a .dsl file, the kept models with the last changed first, and the examples.
 * Its button has the open model's name. Esc, a click or the focus going elsewhere, and any choice close it.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) closed; O(m) per render while open where m = the kept models' size, as the store reads each one
 * - Cyclomatic Complexity (CC): 4 measured by ESLint's complexity rule, its handlers at most 2 and an entry 5; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function ModelsMenu({ models, examples, onPick, onFiles, onDelete }: Props) {
  const [on, setOn] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const { at, name } = models.view;
  useEffect(() => {
    if (!on) return;
    const out = (e: Event) => { if (!root.current!.contains(e.target as Node)) setOn(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOn(false);
      button.current!.focus();
    };
    document.addEventListener("pointerdown", out);
    document.addEventListener("focusin", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("focusin", out);
      document.removeEventListener("keydown", key);
    };
  }, [on]);
  const pick = (to: string) => {
    setOn(false);
    button.current!.focus();
    onPick(to);
  };
  const kept = on ? models.list() : [];
  return (
    <div className="models" ref={root}>
      <button type="button" ref={button} className="btn models__button" aria-expanded={on} aria-controls="models-menu" onClick={() => setOn(!on)}>
        <span className="sr">Models, open: </span>
        <span className="models__name">{name}</span>
        <span aria-hidden="true">▾</span>
      </button>
      <input
        ref={file}
        type="file"
        accept=".dsl,.txt"
        multiple
        hidden
        onChange={(e) => {
          const files = [...e.target.files!];
          e.target.value = ""; // so the same file can be opened again
          onFiles(files);
        }}
      />
      {on && (
        <div className="menu" id="models-menu" role="group" aria-label="Models">
          <div className="menu__acts">
            <button type="button" className="btn btn--ink" onClick={() => pick(NEW)}>New model</button>
            <button type="button" className="btn" onClick={() => { setOn(false); button.current!.focus(); file.current!.click(); }}>Open a .dsl file</button>
          </div>
          <p>Or drop a .dsl file anywhere on the page.</p>
          <h2>Your models, kept in this browser</h2>
          {kept.length ? (
            <ul>{kept.map((m) => <Entry key={m.id} name={m.name} at={m.id} open={m.id === at} changed={m.updatedAt} onPick={pick} onDelete={() => { setOn(false); onDelete(m.id, m.name); }} />)}</ul>
          ) : (
            <p>None yet. Start one, or change an example.</p>
          )}
          <h2>Examples</h2>
          <ul>{examples.map((x) => <Entry key={x} name={x} at={x} open={x === at} onPick={pick} />)}</ul>
        </div>
      )}
    </div>
  );
}
