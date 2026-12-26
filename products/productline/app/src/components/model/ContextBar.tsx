import { useId, useRef, useState } from "react";
import { contextsIn, EVERYTHING, matches, OVERVIEW, titleOf, type ContextRow, type Shown } from "@/lib/model/contexts-view";

interface FinderProps {
  names: string[];
  onFind: (name: string) => void;
  onTold: (words: string) => void;
}

/**
 * Find a name (spec 078 FR-042): a field with a list of the names that hold its letters. Enter takes the first of them.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (every key in the field)
 * - Complexity: O(N) where N = names of the model
 * - Cyclomatic Complexity (CC): 10 in the keys, measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e contexts.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 10.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Finder({ names, onFind, onTold }: FinderProps) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const asked = text.trim();
  const found = open && asked ? matches(names, asked) : [];
  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const take = (name: string | undefined) => {
    close();
    if (!asked) return;
    if (!name) return onTold(`No name has “${asked}” in it.`);
    setText(name);
    onFind(name);
    requestAnimationFrame(() => field.current?.select()); // the next name is typed over it
  };
  const onKeyDown = (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (ev.nativeEvent.isComposing) return;
    if (ev.key === "Enter") {
      ev.preventDefault();
      return take(found[active] ?? (names.includes(asked) ? asked : matches(names, asked)[0]));
    }
    if (!found.length) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (step) setActive(active < 0 && step < 0 ? found.length - 1 : (active + step + found.length) % found.length);
    else if (ev.key === "Escape") close();
    else return;
    ev.preventDefault();
  };
  return (
    <div className="mb-finder">
      <input
        ref={field}
        type="search"
        role="combobox"
        aria-label="Find a name"
        aria-autocomplete="list"
        aria-expanded={found.length > 0}
        aria-controls={id}
        aria-activedescendant={found[active] && `${id}-${active}`}
        placeholder="Find a name"
        autoComplete="off"
        spellCheck={false}
        className="mb-field"
        value={text}
        onChange={(ev) => {
          setText(ev.target.value);
          setOpen(true);
          setActive(-1);
          onTold("");
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      <ul id={id} role="listbox" aria-label="Names" className="mb-names" hidden={!found.length}>
        {found.map((name, i) => (
          <li
            key={name}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === active}
            // Before the field loses its focus, which closes the list.
            onMouseDown={(ev) => {
              ev.preventDefault();
              take(name);
            }}
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

const PREFIX = "in:";

/**
 * Which context is drawn, the ones beside it, and a name to find (spec 078 User Story 5).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(C) where C = contexts
 * - Cyclomatic Complexity (CC): 6 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e contexts.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function ContextBar({ rows, shown, onOpen, ...finder }: FinderProps & { rows: ContextRow[]; shown: Shown; onOpen: (context: Shown) => void }) {
  const id = useId();
  const contexts = contextsIn(rows);
  const row = shown ? rows.find((r) => r.name === shown) : undefined;
  const near = (words: string, names: string[] = []) =>
    names.length > 0 && (
      <span className="mb-near" role="group" aria-label={words}>
        <span>{words}</span>
        {names.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              onOpen(name);
              document.getElementById(id)?.focus(); // this button goes away
            }}
          >
            {titleOf(name, rows)}
          </button>
        ))}
      </span>
    );
  return (
    <div className="mb-where text-xs">
      {contexts.length > 1 && (
        <label className="mb-context">
          Context
          <select
            id={id}
            className="mb-field"
            data-testid="context"
            value={shown === OVERVIEW ? "overview" : PREFIX + shown}
            onChange={(ev) => onOpen(ev.target.value === "overview" ? OVERVIEW : ev.target.value.slice(PREFIX.length))}
          >
            <option value="overview">Overview</option>
            {contexts.map((name) => (
              <option key={name} value={PREFIX + name}>
                {name}
              </option>
            ))}
            <option value={PREFIX + EVERYTHING}>Everything</option>
          </select>
        </label>
      )}
      <Finder {...finder} />
      {near("Uses events from", row?.uses)}
      {near("Used by", row?.usedBy)}
    </div>
  );
}
