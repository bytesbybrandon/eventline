import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useKeptModel } from "@/hooks/use-kept-model";
import { runFrontline, type Screen, type Shown as Result } from "@/lib/frontline";
import { gapsOn, readAddress, statesOf, writeAddress, type Address, type Size } from "@/lib/frontline-view";
import { Board } from "@/components/frontline/Board";
import { Coverage } from "@/components/frontline/Coverage";
import toolLibrary from "@/examples/frontline/tool-library.dsl?raw";
import billing from "@/examples/frontline/billing.dsl?raw";
import twitterPure from "@/examples/frontline/twitter-pure.dsl?raw";
import twitterUi from "@/examples/frontline/twitter-ui.dsl?raw";

// frontline's page (spec 075): the real version of the design mock's app, on frontline's real engine.

const EXAMPLES: Record<string, string> = { billing, "twitter-pure": twitterPure, "twitter-ui": twitterUi, "tool-library": toolLibrary };
const MODELS = Object.keys(EXAMPLES);
const PAGE = "Wireframe page";
// The status line: the CLI's error, and that the screens shown are older when there are any.
const say = (error: string, kept: boolean) => (error && kept ? `${error}. The screens are from the last version that parsed.` : error);

const Pick = ({ legend, name, values, value, onPick }: { legend: string; name: string; values: [string, string][]; value: string; onPick: (v: string) => void }) => (
  <fieldset className="pick">
    <legend className="sr">{legend}</legend>
    {values.map(([v, text]) => (
      <label key={v}>
        <input type="radio" name={name} value={v} checked={value === v} onChange={() => onPick(v)} />
        {text}
      </label>
    ))}
  </fieldset>
);

/**
 * Runs the engine on the text, at once for an example and 300 ms after typing stops, and keeps the last result that parsed.
 * Marks pl:status and pl:painted after each run, for the keypress budget (e2e-frontline/budget.spec.ts).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(n) per run in the model's size
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its run effect 2, its timer 3 and its mark effect 2; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function useRun(text: string, typed: React.MutableRefObject<boolean>) {
  const [shown, setShown] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [runs, setRuns] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      const r = runFrontline(text);
      if (r.ok) setShown(r);
      setError(r.ok ? "" : r.message);
      setRuns((n) => n + 1);
    }, typed.current ? 300 : 0);
    typed.current = false;
    return () => clearTimeout(timer);
  }, [text, typed]);
  // PERFORMANCE-STANDARDS.md: pl:status once the result is in the page, pl:painted after the next frame is drawn.
  useEffect(() => {
    if (!runs) return;
    performance.mark("pl:status");
    let timer = 0;
    const frame = requestAnimationFrame(() => { timer = window.setTimeout(() => performance.mark("pl:painted")); });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [runs]);
  return { shown, error };
}

/**
 * Full screen over the display while `full` is on, and back when the browser leaves it or Esc is pressed.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured by ESLint's complexity rule, its handlers 2 each; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function useFull(full: boolean, leave: () => void) {
  useEffect(() => {
    if (!full) return;
    document.documentElement.requestFullscreen?.().catch(() => {});
    const out = () => { if (!document.fullscreenElement) leave(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") leave(); };
    document.addEventListener("fullscreenchange", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", out);
      document.removeEventListener("keydown", key);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [full, leave]);
}

interface Bar {
  shown: Result | null;
  ui: Address;
  full: boolean;
  onShow: (screen: string | null, state?: string) => void;
}

/**
 * The stage's tabs (All screens, one per screen with its gap count, Wireframe page), the size pick and Full screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 4 measured by ESLint's complexity rule, its tab callback 3; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function StageTop({ shown, open, page, ui, full, onShow, onPage, onSize, onFull }: Bar & { open: Screen | null; page: boolean; onPage: () => void; onSize: (s: Size) => void; onFull: () => void }) {
  return (
          <div className="stage__top" inert={full}>
            <div className="tabs">
              <button type="button" aria-pressed={!page && !open} onClick={() => onShow(null)}>All screens</button>
              {shown?.drawn.map((s) => {
                const n = gapsOn(shown.coverage, s);
                return (
                  <button type="button" key={s.name} aria-pressed={!page && open === s} onClick={() => onShow(s.name)}>
                    {s.name}
                    {n > 0 && <sup>{n}<span className="sr"> gaps</span></sup>}
                  </button>
                );
              })}
              <button type="button" aria-pressed={page} onClick={() => onPage()}>{PAGE}</button>
            </div>
            <div className="sizes">
              <Pick legend="Screen size" name="size" values={[["desktop", "Desktop"], ["tablet", "Tablet"], ["phone", "Phone"]]} value={ui.size} onPick={(size) => onSize(size as Size)} />
              <button type="button" className="btn" hidden={!open || page} onClick={() => onFull()}>Full screen</button>
            </div>
          </div>
  );
}

/**
 * The state bar: one screen's states, the gap ones in red, or a line about the board.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function StateBar({ shown, open, ui, full, onShow }: Bar & { open: Screen | null }) {
  const people = new Set(shown?.drawn.flatMap((s) => s.actors.map((a) => a.name)) ?? []).size;
  return (
          <div className="bar" inert={full}>
            {open ? (
              <>
                <span>State</span>
                {statesOf(open).map((s) => (
                  <button type="button" key={s.id} className={`state${s.gap ? " is-gap" : ""}`} aria-pressed={ui.state === s.id} onClick={() => onShow(open.name, s.id)}>{s.label}</button>
                ))}
              </>
            ) : (
              <span>{shown ? `${shown.drawn.length} screens for ${people} kinds of people. Open one to see its states.` : "Reading the model."}</span>
            )}
          </div>
  );
}

/**
 * What the stage shows once a model has parsed: the wireframe page or the board, faded while the text does not parse.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render, plus the board's
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Shown({ shown, open, page, ui, full, error, onShow, onLeave }: Bar & { shown: Result; open: Screen | null; page: boolean; error: string; onLeave: () => void }) {
  return (
    <div className={error ? "is-stale" : ""}>
        {page ? (
          <iframe className="page" sandbox="" title={`frontline's wireframe page of ${ui.model}.dsl`} srcDoc={shown.html} />
        ) : (
          <Board shown={shown} screen={open?.name ?? null} state={ui.state} size={ui.size} full={full} onOpen={(n) => onShow(n)} onLeave={onLeave} />
        )}
    </div>
  );
}

/**
 * The page: the example pick, the model, the screens stage and the coverage panel, with its place kept in the address.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 8 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 8.0 at full coverage; threshold <= 25
 * - Caching: none
 */
const Frontline = () => {
  const kept = useKeptModel();
  // The tool library opens as the landing page left it, when it did (spec 076 FR-017).
  const textOf = (model: string) => (model === "tool-library" && kept.read()) || EXAMPLES[model];
  const [ui, setUi] = useState<Address>(() => readAddress(location.search, MODELS));
  const [text, setText] = useState(() => textOf(ui.model));
  const [page, setPage] = useState(false);
  const [full, setFull] = useState(false);
  const typed = useRef(false);
  const { shown, error } = useRun(text, typed);
  const leave = useRef(() => setFull(false)).current;
  useFull(full, leave);
  useEffect(() => history.replaceState(history.state, "", writeAddress(ui)), [ui]);
  useEffect(() => { document.title = `${ui.model}.dsl - frontline`; }, [ui.model]);
  const open = shown?.drawn.find((s) => s.name === ui.screen) ?? null;
  const show = (screen: string | null, state = "normal") => { setPage(false); setUi((u) => ({ ...u, screen, state })); };
  const pick = (model: string) => { setText(textOf(model)); setPage(false); setUi((u) => ({ ...u, model, screen: null, state: "normal" })); };
  return (
    <>
      <a className="skip" href="#stage">Skip to the screens</a>
      <header className="top" inert={full}>
        <Link className="mark" to="/">
          <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true"><path d="M1 1h24v18H1z" fill="none" stroke="currentColor" strokeWidth="2" /><path className="mark__film" d="M15 2h9v16h-9z" /></svg>
          frontline
        </Link>
        <h1 className="sr">frontline: the screens an eventline model states</h1>
        <Pick legend="Example model" name="model" values={MODELS.map((m) => [m, `${m}.dsl`])} value={ui.model} onPick={pick} />
      </header>
      <main className={`work${full ? " is-full" : ""}`} id="content">
        <section className="stage" id="stage" tabIndex={-1} aria-label="Screens">
          <StageTop shown={shown} open={open} page={page} ui={ui} full={full} onShow={show} onPage={() => setPage(true)} onSize={(size) => setUi((u) => ({ ...u, size }))} onFull={() => setFull(true)} />
          <StateBar shown={shown} open={open && !page ? open : null} ui={ui} full={full} onShow={show} />
          {shown && <Shown shown={shown} open={open} page={page} ui={ui} full={full} error={error} onShow={show} onLeave={leave} />}
          <p className="say" role="status">{say(error, shown !== null)}</p>
        </section>
        <section className="model" id="model-pane" aria-labelledby="model-h" inert={full}>
          <h2 id="model-h">Model</h2>
          <label className="note" htmlFor="model-text">Paste or edit an eventline model; frontline reads it as you type.</label>
          <textarea id="model-text" spellCheck={false} value={text} onChange={(e) => { performance.mark("pl:key"); typed.current = true; setText(e.target.value); }} />
        </section>
        {shown && <div inert={full} className="cover-wrap"><Coverage shown={shown} onFind={show} /></div>}
      </main>
    </>
  );
};

export default Frontline;
