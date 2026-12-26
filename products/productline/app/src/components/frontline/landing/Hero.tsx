import { Link } from "react-router-dom";
import { Screen } from "@/components/frontline/Screen";
import { Question } from "@/components/frontline/landing/Question";
import type { Shown } from "@/lib/frontline";
import type { Gap } from "@/lib/frontline-gaps";
import type { useMessage } from "@/hooks/use-message";

const Shout = () => (
  <>
    <span>What did </span>
    <span>you forget </span>
    <span>to draw?</span>
  </>
);

interface Props { gap: Gap; result: Shown; written: string; message: ReturnType<typeof useMessage>; onPeel: () => void }

/**
 * The first screen (spec 076 US1, US2): the headline on film over the screen with the refusal nobody wrote words for, and the question.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(p) per render where p = the screen's parts
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its callback 2; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function Hero({ gap, result, written, message, onPeel }: Props) {
  const screen = result.drawn.find((s) => s.stated && s.parts.some((p) => p.name === gap.element))!;
  const state = `reject:${gap.name}`;
  const refusal = screen.parts.flatMap((p) => (p.kind === "command" ? p.refusals : [])).find((r) => r.code === gap.name)!;
  return (
    <section className="act" aria-labelledby="shout">
      <div className="peel">
        <div className="bench">
          <Question refusal={refusal} written={written} message={message}>
            <Link className="btn btn--ink" to={`/app/?model=tool-library&screen=${screen.name}&state=${encodeURIComponent(state)}`}>Open this screen in the app</Link>
          </Question>
          <div className="easel">
            <div className="sheet easel__screen" inert>
              <Screen screen={screen} all={result.drawn} system={result.system} state={state} onGo={() => {}} />
            </div>
          </div>
        </div>
        <div className="cast" />
        <div className="film film--cut" />
        <div className="film film--veil" />
        <div className="film film--say">
          <h1 className="shout" id="shout"><Shout /></h1>
          <div className="say__foot">
            <p>frontline turns your event model into screens, then covers in red whatever they leave out.</p>
            <button type="button" className="btn btn--sheet" onClick={onPeel}>Peel it back</button>
          </div>
        </div>
        <div className="flap" aria-hidden="true"><div className="film film--flap"><p className="shout"><Shout /></p></div></div>
        <div className="film film--gleam" />
      </div>
    </section>
  );
}
