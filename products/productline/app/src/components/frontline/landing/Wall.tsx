import { useLayoutEffect, useRef } from "react";
import { PartBox } from "@/components/frontline/Screen";
import { Film } from "@/components/frontline/landing/Film";
import { isStill } from "@/hooks/use-peeling";
import type { Model } from "@/hooks/use-answers";
import { EXAMPLE_ANSWERS, fixText, inWords, linesIn, partOf, stateFor, wordsFor, type Gap } from "@/lib/frontline-gaps";

/**
 * One gap as a sheet of film, and under it the line that closes it and the part the engine then draws (spec 076 US3).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(p) per render where p = parts
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its effect 4; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 4.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Tile({ gap, model, open, onClose }: { gap: Gap; model: Model; open: boolean; onClose: () => void }) {
  const { title, why, how } = wordsFor(gap);
  const part = partOf(model.done.drawn, gap.kind, gap.element)!;
  const under = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  useLayoutEffect(() => { if (!open && pressed.current) under.current?.focus({ preventScroll: true }); }, [open]);
  return (
    <li className="tile" data-gap={gap.key}>
      <div className="tile__under" ref={under} tabIndex={-1} inert={open}>
        <p className="tile__fix">{how}</p>
        <code className="tile__code">{fixText(model.text, gap, EXAMPLE_ANSWERS[gap.key])}</code>
        <div className="sheet" inert><div className="gen gen--wire"><PartBox p={part} state={stateFor(gap, part)} pending={false} /></div></div>
      </div>
      <Film>
        <button type="button" className="film film--say" inert={!open} onClick={() => { pressed.current = true; onClose(); }}>
          <span className="tile__line">Line {gap.line}</span>
          <b>{title}</b>
          <span className="tile__why">{why}</span>
        </button>
      </Film>
    </li>
  );
}

/** The other gaps, side by side where there is room. */
export const Wall = ({ gaps, model, open, onClose }: { gaps: Gap[]; model: Model; open: Set<string>; onClose: (gap: Gap) => void }) => (
  <section className="wall" id="gaps" aria-labelledby="wall-h">
    <div className="wall__pin">
      <div className="wall__say">
        <h2 id="wall-h">It caught {inWords(gaps.length)} more.</h2>
        <p>
          Each one comes from a line in the same {linesIn(model.text)}-line model.{" "}
          {isStill() ? "Press a sheet to see what closes it." : "Keep scrolling to pull off the film, or press a sheet."}
        </p>
      </div>
      <ul className="tiles">{gaps.map((g) => <Tile key={g.key} gap={g} model={model} open={open.has(g.key)} onClose={() => onClose(g)} />)}</ul>
    </div>
  </section>
);
