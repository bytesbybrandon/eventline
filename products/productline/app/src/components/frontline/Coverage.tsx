import type { Shown } from "@/lib/frontline";

// The coverage panel (spec 075 FR-008): frontline's gaps, as the mock lists them, then what the mock has no place for:
// eventline's findings and the elements with no screen. The engine reports only what fails, so there are no passing cells.

const STATE: Record<string, (e: { code?: string; name?: string }) => string> = {
  "unmessaged-refusal": (e) => `reject:${e.code}`,
  "list-without-empty": (e) => `empty:${e.name}`,
};

interface Item { message: string; line: number | null; screen?: string; state: string }

/**
 * Each coverage finding with the screen and state it is about, when the model has one.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view helper)
 * - Complexity: O(f * s) where f, s = findings and screens
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its finding callback 6; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function itemsOf(shown: Shown): Item[] {
  return shown.coverage.flatMap((i) => i.findings.map((f, n) => {
    const e = (i.entries[n] ?? {}) as { screen?: string; name?: string; code?: string };
    const screen = e.screen ?? shown.drawn.find((s) => s.parts.some((p) => p.name === e.name))?.name;
    return { message: f.message, line: f.line, screen, state: STATE[i.id]?.(e) ?? "normal" };
  }));
}

const at = (line: number | null) => (line === null ? "" : `Line ${line}`);

/**
 * The panel: the count, a cell per gap, each gap that opens its screen, the other gaps, eventline's findings and the elements with no screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(f) per render where f = findings
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function Coverage({ shown, onFind }: { shown: Shown; onFind: (screen: string, state: string) => void }) {
  const items = itemsOf(shown);
  const gaps = shown.findings.filter((f) => f.kind === "gap");
  const found = shown.findings.filter((f) => f.kind === "finding");
  const total = items.length + gaps.length;
  const c = shown.counts;
  return (
    <section className="cover" id="cover" aria-labelledby="cover-h">
      <h2 id="cover-h">{total ? `${total} ${total === 1 ? "gap" : "gaps"}` : "Everything is covered"}</h2>
      <div className="cells" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className="is-gap" />)}</div>
      <p>
        {c.stated_screens} stated and {c.suggested_screens} suggested screens; {c.coverage} coverage findings and {c.gaps} other gaps;
        {" "}{c.errors} errors, {c.warnings} warnings and {c.infos} notes from eventline.
      </p>
      <ul>
        {items.map((it, n) => (
          <li key={`c${n}`}>
            <button type="button" className="find" disabled={!it.screen} onClick={() => it.screen && onFind(it.screen, it.state)}>
              {it.message}
              <span>{at(it.line)}</span>
            </button>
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
