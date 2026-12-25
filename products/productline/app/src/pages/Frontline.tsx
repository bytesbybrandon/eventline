import { useEffect, useRef, useState } from "react";
import { runFrontline, type Shown } from "@/lib/frontline";
import { gapsOn, readAddress, statesOf, writeAddress, type Address, type Size } from "@/lib/frontline-view";
import { Board } from "@/components/frontline/Board";
import { Coverage } from "@/components/frontline/Coverage";
import billing from "@/examples/frontline/billing.dsl?raw";
import twitterPure from "@/examples/frontline/twitter-pure.dsl?raw";
import twitterUi from "@/examples/frontline/twitter-ui.dsl?raw";

// frontline's page (spec 075): the real version of the design mock's app, on frontline's real engine.

const EXAMPLES: Record<string, string> = { billing, "twitter-pure": twitterPure, "twitter-ui": twitterUi };
const MODELS = Object.keys(EXAMPLES);
const PAGE = "Wireframe page";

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
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(n) per run in the model's size
 * - Cyclomatic Complexity (CC): 3 counted by hand, its timer 3; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function useRun(text: string, typed: React.MutableRefObject<boolean>) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      const r = runFrontline(text);
      if (r.ok) setShown(r);
      setError(r.ok ? "" : r.message);
    }, typed.current ? 300 : 0);
    typed.current = false;
    return () => clearTimeout(timer);
  }, [text, typed]);
  return { shown, error };
}

/**
 * Full screen over the display while `full` is on, and back when the browser leaves it or Esc is pressed.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 counted by hand, its handlers 2 each; target <= 15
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

/**
 * The page: the example pick, the model, the screens stage and the coverage panel, with its place kept in the address.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 7 counted by hand; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
const Frontline = () => {
  const [ui, setUi] = useState<Address>(() => readAddress(location.search, MODELS));
  const [text, setText] = useState(() => EXAMPLES[ui.model]);
  const [page, setPage] = useState(false);
  const [full, setFull] = useState(false);
  const typed = useRef(false);
  const { shown, error } = useRun(text, typed);
  const leave = useRef(() => setFull(false)).current;
  useFull(full, leave);
  useEffect(() => history.replaceState(history.state, "", writeAddress(ui)), [ui]);
  const open = shown?.drawn.find((s) => s.name === ui.screen) ?? null;
  const show = (screen: string | null, state = "normal") => { setPage(false); setUi((u) => ({ ...u, screen, state })); };
  const pick = (model: string) => { setText(EXAMPLES[model]); setPage(false); setUi((u) => ({ ...u, model, screen: null, state: "normal" })); };
  const people = new Set(shown?.drawn.flatMap((s) => s.actors.map((a) => a.name)) ?? []).size;
  return (
    <>
      <a className="skip" href="#stage">Skip to the screens</a>
      <header className="top" inert={full}>
        <span className="mark">
          <svg width="26" height="20" viewBox="0 0 26 20" aria-hidden="true"><path d="M1 1h24v18H1z" fill="none" stroke="currentColor" strokeWidth="2" /><path className="mark__film" d="M15 2h9v16h-9z" /></svg>
          frontline
        </span>
        <h1 className="sr">frontline: the screens an eventline model states</h1>
        <Pick legend="Example model" name="model" values={MODELS.map((m) => [m, `${m}.dsl`])} value={ui.model} onPick={pick} />
      </header>
      <main className={`work${full ? " is-full" : ""}`} id="content">
        <section className="stage" id="stage" tabIndex={-1} aria-label="Screens">
          <div className="stage__top" inert={full}>
            <div className="tabs">
              <button type="button" aria-pressed={!page && !open} onClick={() => show(null)}>All screens</button>
              {shown?.drawn.map((s) => {
                const n = gapsOn(shown.coverage, s);
                return (
                  <button type="button" key={s.name} aria-pressed={!page && open === s} onClick={() => show(s.name)}>
                    {s.name}
                    {n > 0 && <sup>{n}<span className="sr"> gaps</span></sup>}
                  </button>
                );
              })}
              <button type="button" aria-pressed={page} onClick={() => setPage(true)}>{PAGE}</button>
            </div>
            <div className="sizes">
              <Pick legend="Screen size" name="size" values={[["desktop", "Desktop"], ["tablet", "Tablet"], ["phone", "Phone"]]} value={ui.size} onPick={(size) => setUi((u) => ({ ...u, size: size as Size }))} />
              <button type="button" className="btn" hidden={!open || page} onClick={() => setFull(true)}>Full screen</button>
            </div>
          </div>
          <div className="bar" inert={full}>
            {open && !page ? (
              <>
                <span>State</span>
                {statesOf(open).map((s) => (
                  <button type="button" key={s.id} className={`state${s.gap ? " is-gap" : ""}`} aria-pressed={ui.state === s.id} onClick={() => show(open.name, s.id)}>{s.label}</button>
                ))}
              </>
            ) : (
              <span>{shown ? `${shown.drawn.length} screens for ${people} kinds of people. Open one to see its states.` : "Reading the model."}</span>
            )}
          </div>
          <div className={error ? "is-stale" : ""}>
            {shown && page && <iframe className="page" sandbox="" title={`frontline's wireframe page of ${ui.model}.dsl`} srcDoc={shown.html} />}
            {shown && !page && <Board shown={shown} screen={open?.name ?? null} state={ui.state} size={ui.size} full={full} onOpen={(n) => show(n)} onLeave={leave} />}
          </div>
          <p className="say" role="status">{error && `${error}${shown ? ". The screens are from the last version that parsed." : ""}`}</p>
        </section>
        <section className="model" id="model-pane" aria-labelledby="model-h" inert={full}>
          <h2 id="model-h">Model</h2>
          <label className="note" htmlFor="model-text">Paste or edit an eventline model; frontline reads it as you type.</label>
          <textarea id="model-text" spellCheck={false} value={text} onChange={(e) => { typed.current = true; setText(e.target.value); }} />
        </section>
        {shown && <div inert={full} className="cover-wrap"><Coverage shown={shown} onFind={show} /></div>}
      </main>
    </>
  );
};

export default Frontline;
