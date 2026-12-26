import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Hero } from "@/components/frontline/landing/Hero";
import { Last } from "@/components/frontline/landing/Last";
import { Wall } from "@/components/frontline/landing/Wall";
import { useAnswers } from "@/hooks/use-answers";
import { useMessage } from "@/hooks/use-message";
import { bring, usePeeling } from "@/hooks/use-peeling";
import { EXAMPLE_ANSWERS, fixText, leftWords, type Gap } from "@/lib/frontline-gaps";
import "@/styles/frontline-landing.css";

// frontline's front door (spec 076): the real version of the design mock's landing page. The engine says which gaps are open.

const REPO = "https://github.com/bytesbybrandon/productline/blob/main/products/";
const README = `${REPO}frontline/README.md`; // until frontline has a docs page
const MODEL = `${REPO}productline/app/src/examples/frontline/tool-library.dsl`;
const MESSAGE = "unmessaged-refusal";
// The wall's order, as in the mock.
const ORDER = ["unoffered-command", "stale-front-fact", "list-without-empty", "unshown-read-model"];

const Links = ({ className }: { className?: string }) => (
  <>
    <a className={className} href={README}>Docs</a>
    <a className={className} href={__EVENTLINE_BASE__}>eventline</a>
    <a className={className} href={__ARCHLINE_BASE__}>archline</a>
  </>
);

/**
 * The landing page: its sections, the visitor's answers, and what a press moves the focus to.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(g * p) per render where g, p = gaps and parts
 * - Cyclomatic Complexity (CC): 6 measured by ESLint's complexity rule, its callbacks 4; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
const FrontlineLanding = () => {
  const root = useRef<HTMLDivElement>(null);
  const { model, now, open, settle } = useAnswers();
  const [tally, setTally] = useState(false);
  const keys = useMemo(() => new Set(open.map((g) => g.key)), [open]);
  const unsaid = model.gaps.find((g) => g.rule === MESSAGE)!;
  const others = useMemo(() => ORDER.flatMap((rule) => model.gaps.filter((g) => g.rule === rule)), [model]);
  const left = open.length;

  // The film over the missing message, measured while it is still there, so a scrap of it can come off once the engine clears the gap.
  const strip = useRef<DOMRect | null>(null);
  const write = useCallback((text: string) => {
    strip.current = root.current?.querySelector(".easel .f-film")?.getBoundingClientRect() ?? null;
    settle([[unsaid, text]]);
  }, [settle, unsaid]);
  const message = useMessage(EXAMPLE_ANSWERS[unsaid.key], write);
  const close = (gap: Gap) => settle([[gap, EXAMPLE_ANSWERS[gap.key]]]);
  const peeling = usePeeling(root, {
    onPull: (key) => close(model.gaps.find((g) => g.key === key)!),
    onPassed: message.passed,
    onTally: setTally,
  }, keys);
  const said = !keys.has(unsaid.key);
  useEffect(() => { if (said && strip.current) peeling.current?.scrap(strip.current); }, [said, peeling]);

  useEffect(() => {
    document.title = "frontline: what did you forget to draw?";
    return () => scrollTo(0, 0); // the app starts at its top
  }, []);

  const peel = () => {
    peeling.current?.reveal();
    document.getElementById("ask-h")?.focus({ preventScroll: true });
  };
  const next = () => {
    const tile = [...root.current!.querySelectorAll<HTMLElement>(".tile")].find((el) => keys.has(el.dataset.gap!));
    if (!tile) {
      peeling.current?.reveal();
      return message.box.current?.focus({ preventScroll: true });
    }
    tile.querySelector("button")!.focus({ preventScroll: true });
    bring(tile);
  };
  const all = () => {
    if (!said) message.fill(true);
    settle(others.filter((g) => keys.has(g.key)).map((g) => [g, EXAMPLE_ANSWERS[g.key]]));
  };

  return (
    <div className="landing" ref={root}>
      <a className="skip" href="#gaps">Skip to the gaps</a>
      <header className="head">
        <Link className="mark is-on-film" to="/">
          <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true"><path d="M1 1h24v18H1z" fill="none" stroke="currentColor" strokeWidth="2" /><path className="mark__film" d="M15 2h9v16h-9z" /></svg>
          frontline
        </Link>
        <nav aria-label="Site"><Links className="is-on-film" /></nav>
        <Link className="btn is-on-film" to="/app/?model=tool-library">Open the app</Link>
      </header>
      <main id="content">
        <Hero gap={unsaid} result={now.result} written={fixText(now.text, unsaid, now.answers[unsaid.key] ?? "")} message={message} onPeel={peel} />
        <Wall gaps={others} model={model} open={keys} onClose={close} />
        <Last gaps={model.gaps} left={left} onAll={all} />
      </main>
      {tally && left > 0 && <button type="button" className="tally" onClick={next}>{leftWords(left)}</button>}
      <p className="sr" role="status">{left === model.gaps.length ? "" : left ? `${leftWords(left)}.` : "Nothing left out."}</p>
      <footer className="foot">
        <p>The tool library is an example model, written for this page. <a href={MODEL}>Read its text</a>.</p>
        <p className="foot__links"><Links /><Link to="/app/">App</Link><a href={__EVENTLINE_BASE__.replace(/[^/]+\/$/, "")}>productline</a></p>
      </footer>
    </div>
  );
};

export default FrontlineLanding;
