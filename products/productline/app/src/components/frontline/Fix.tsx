import { useId, useState } from "react";
import type { Shown } from "@/lib/frontline";
import type { Gap } from "@/lib/frontline-gaps";
import { suggestionFor, type Ask } from "@/lib/frontline-fix";

interface Props { gap: Gap; shown: Shown; off: boolean; about: string; onAsk: (ask: Ask) => void }

/**
 * Puts an element on the screen the engine suggests, whole, or on a stated screen the visitor picks (spec 081 FR-002).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s * p) per render where s, p = screens and parts
 * - Cyclomatic Complexity (CC): 9 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 9.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Place({ gap, shown, off, about, onAsk }: Props) {
  const stated = shown.drawn.filter((s) => s.stated).map((s) => s.name);
  const [picked, setPicked] = useState("");
  const screen = suggestionFor(shown.drawn, gap);
  const parts = screen?.parts ?? [];
  const to = stated.includes(picked) ? picked : stated[0];
  return (
    <>
      <div className="fixes">
        {screen && (
          <button type="button" className="btn" aria-disabled={off} aria-describedby={about} onClick={() => onAsk({ put: "" })}>
            Put it on {screen.name}{parts.length > 1 && `, ${parts.length} parts`}
          </button>
        )}
        {gap.kind === "view" && <button type="button" className="btn" aria-disabled={off} aria-describedby={about} onClick={() => onAsk({ projection: true })}>No one reads it</button>}
      </div>
      {parts.length > 1 && (
        <details className="parts">
          <summary>The {parts.length} parts it writes</summary>
          <ul>{parts.map((p) => <li key={`${p.kind}:${p.line}`}><code>{p.name}</code></li>)}</ul>
        </details>
      )}
      {to && (
        <form className="other" onSubmit={(e) => { e.preventDefault(); onAsk({ put: to }); }}>
          <label>
            Or on a screen you have
            <select value={to} onChange={(e) => setPicked(e.target.value)}>
              {stated.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <button type="submit" className="btn" aria-disabled={off} aria-describedby={about}>Put it there</button>
        </form>
      )}
    </>
  );
}

function Words({ gap, off, about, onAsk }: Props) {
  const id = useId();
  return (
    <form onSubmit={(e) => { e.preventDefault(); onAsk({ words: String(new FormData(e.currentTarget).get("words")) }); }}>
      <label htmlFor={id}>{gap.rule === "unmessaged-refusal" ? "Message people see" : "What the empty list says"}</label>
      <input id={id} name="words" required pattern=".*\S.*" title="Type at least one word." autoComplete="off" aria-describedby={about} />
      <button type="submit" className="btn" aria-disabled={off} aria-describedby={about}>Save</button>
    </form>
  );
}

/** The mock's control for a gap (spec 081 FR-001). `off` says so and does nothing, and keeps the focus where it is. */
export function Fix(p: Props) {
  const asks = { ...p, onAsk: (ask: Ask) => { if (!p.off) p.onAsk(ask); } };
  if (p.gap.rule === "stale-front-fact") {
    return <div className="fixes"><button type="button" className="btn" aria-disabled={p.off} aria-describedby={p.about} onClick={() => asks.onAsk({ remove: true })}>Remove the message</button></div>;
  }
  return p.gap.rule === "unoffered-command" || p.gap.rule === "unshown-read-model" ? <Place {...asks} /> : <Words {...asks} />;
}
