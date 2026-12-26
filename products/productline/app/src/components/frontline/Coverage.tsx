import { useEffect, useId, useRef } from "react";
import type { Shown } from "@/lib/frontline";
import { openGaps, wordsFor, type Gap } from "@/lib/frontline-gaps";
import { placeOf } from "@/lib/frontline-fix";
import type { Fixes } from "@/hooks/use-fixes";
import { Fix } from "@/components/frontline/Fix";

// The coverage panel (spec 075 FR-008, spec 081): frontline's gaps with the mock's controls, then what the mock has no place for:
// eventline's findings and the elements with no screen. The engine reports only what fails, so there are no passing cells.

interface Item { id: string; gap: Gap; title: string; why: string; screen: string | null; state: string }

/** Each coverage finding with its words, and the screen and state it is about when the model has one. */
function itemsOf(shown: Shown): Item[] {
  const seen = new Map<string, number>();
  const messages = shown.coverage.flatMap((i) => i.findings.map((f) => f.message));
  return openGaps(shown).map((gap, n) => {
    // Two elements can share a name, so a gap's place among those of its key tells them apart, and a new line above changes neither.
    const nth = seen.get(gap.key) ?? 0;
    seen.set(gap.key, nth + 1);
    const { title, why } = wordsFor(gap);
    // The landing page's words are for its own model; here a policy may read what no screen shows, which the engine adds after a semicolon.
    const also = messages[n].split("; ").slice(1).map((m) => `; ${m}`).join("");
    const says = gap.rule === "unshown-read-model" ? `The model does not say if people read it${also}.` : why;
    return { id: `${gap.key}#${nth}`, gap, title, why: says, ...placeOf(shown, gap) };
  });
}

interface Props {
  shown: Shown;
  fixes: Fixes;
  /** The controls wait: the text does not parse, or the engine has not read it yet (spec 081 FR-007). */
  off: boolean;
  error: boolean;
  errorLine?: number;
  onFind: (screen: string, state: string, at: { line: number }) => void;
}

const at = (line: number | null) => (line === null ? "" : `Line ${line}`);

/** What the last action did, with Undo, and why the controls are off. The live region is always in the page, so it is read out. */
function Did({ fixes, undoRef, error, line }: { fixes: Fixes; undoRef: React.Ref<HTMLButtonElement>; error: boolean; line?: number }) {
  return (
    <div className="did">
      <p role="status">{fixes.note?.says}</p>
      {fixes.canUndo && <button ref={undoRef} type="button" className="btn" onClick={fixes.undo}>Undo</button>}
      {error && <p className="off">The buttons are off until the model parses again{line ? `. See line ${line}` : ""}.</p>}
    </div>
  );
}

/**
 * The panel: the count, a cell per gap, each gap that opens its screen, the other gaps, eventline's findings and the elements with no screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(f) per render where f = findings
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule, its focus effect 10; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 10.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function Coverage({ shown, fixes, off, error, errorLine, onFind }: Props) {
  const panel = useRef<HTMLElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const about = useId();
  // After an action, once the engine has read the text: the gap that took the settled one's place, or the heading (spec 081 FR-008).
  useEffect(() => {
    const next = fixes.focusNext.current;
    if (next === null) return;
    fixes.focusNext.current = null;
    if (document.activeElement?.matches("#model-pane textarea")) return; // the visitor went on to type
    const rows = panel.current!.querySelectorAll<HTMLElement>("li.gap");
    const row = typeof next === "number" ? rows[Math.min(next, rows.length - 1)] : null;
    const to = row?.querySelector<HTMLElement>(".fixes button, input") ?? (next === "undo" && undo.current) ?? null;
    const at = to || panel.current!.querySelector<HTMLElement>("h2")!;
    at.focus({ preventScroll: true });
    at.scrollIntoView({ block: "nearest" });
  }, [shown, fixes.focusNext]);
  const items = itemsOf(shown);
  const gaps = shown.findings.filter((f) => f.kind === "gap");
  const found = shown.findings.filter((f) => f.kind === "finding");
  const total = items.length + gaps.length;
  const c = shown.counts;
  return (
    <section ref={panel} className="cover" id="cover" aria-labelledby="cover-h">
      <h2 id="cover-h" tabIndex={-1}>{total ? `${total} ${total === 1 ? "gap" : "gaps"}` : "Everything is covered"}</h2>
      <Did fixes={fixes} undoRef={undo} error={error} line={errorLine} />
      <div className="cells" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className="is-gap" />)}</div>
      <p>
        {c.stated_screens} stated and {c.suggested_screens} suggested screens; {c.coverage} coverage findings and {c.gaps} other gaps;
        {" "}{c.errors} errors, {c.warnings} warnings and {c.infos} notes from eventline.
      </p>
      <ul>
        {items.map((it, n) => (
          <li key={it.id} className="gap">
            <button type="button" id={`${about}-${n}`} className="find" disabled={!it.screen} onClick={() => it.screen && onFind(it.screen, it.state, { line: it.gap.line })}>
              {it.title}
              <span>{at(it.gap.line)}: {it.why}</span>
            </button>
            <Fix gap={it.gap} shown={shown} off={off} about={`${about}-${n}`} onAsk={(ask) => fixes.act(it.gap, ask, n)} />
            {fixes.note?.gap && fixes.note.gap.key === it.gap.key && fixes.note.gap.line === it.gap.line && (
              <ul className="copy">{fixes.note.copy!.map((c) => <li key={c.where + c.line}><span>{c.where}:</span><code>{c.line}</code></li>)}</ul>
            )}
          </li>
        ))}
        {gaps.map((g, n) => (
          <li key={`g${n}`}><p className="find">{g.message}<span>{at(g.line)}</span></p></li>
        ))}
      </ul>
      <h3>eventline findings</h3>
      <ul className="plain">
        {found.length ? found.map((f, n) => <li key={n}><code>{f.severity} {f.rule}</code> {f.message} {at(f.line)}</li>) : <li>None.</li>}
      </ul>
      <h3>No screen</h3>
      <ul className="plain">
        {shown.noScreen.length ? shown.noScreen.map((n) => <li key={n.name}><code>{n.name}</code>, by {n.by} {at(n.line)}</li>) : <li>None.</li>}
      </ul>
    </section>
  );
}
