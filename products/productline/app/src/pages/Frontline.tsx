import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { EditorHandle } from "@/components/model/ModelEditor";
import { useFixes } from "@/hooks/use-fixes";
import { useKeptModel } from "@/hooks/use-kept-model";
import type { Target } from "@/hooks/use-light";
import { useModelPane } from "@/hooks/use-model-pane";
import { runFrontline, type Part, type Screen, type Shown as Result } from "@/lib/frontline";
import { gapsByScreen } from "@/lib/frontline-fix";
import { idOf, readAddress, statesOf, wouldRecord, writeAddress, type Address, type Size } from "@/lib/frontline-view";
import { MarkIcon } from "@/components/frontline/MarkIcon";
import { Board } from "@/components/frontline/Board";
import { Coverage } from "@/components/frontline/Coverage";
import { ModelPane } from "@/components/frontline/ModelPane";
import toolLibrary from "@/examples/frontline/tool-library.dsl?raw";
import billing from "@/examples/frontline/billing.dsl?raw";
import twitterPure from "@/examples/frontline/twitter-pure.dsl?raw";
import twitterUi from "@/examples/frontline/twitter-ui.dsl?raw";

// frontline's page (spec 075): the real version of the design mock's app, on frontline's real engine.

const EXAMPLES: Record<string, string> = { billing, "twitter-pure": twitterPure, "twitter-ui": twitterUi, "tool-library": toolLibrary };
const MODELS = Object.keys(EXAMPLES);
const PAGE = "Wireframe page";
// The status line: the CLI's error, and that the screens shown are older when there are any; else what a pressed button would record.
const say = (error: string, kept: boolean, said: string) => (error && kept ? `${error}. The screens are from the last version that parsed.` : error || said);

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
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its run effect 2, its timer 4 and its mark effect 2; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 4.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function useRun(text: string, typed: React.MutableRefObject<boolean>) {
  const [shown, setShown] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [line, setLine] = useState<number>();
  const [read, setRead] = useState<string | null>(null);
  const [from, setFrom] = useState(text);
  const [runs, setRuns] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      const r = runFrontline(text);
      if (r.ok) { setShown(r); setFrom(text); }
      setError(r.ok ? "" : r.message);
      setLine(r.ok ? undefined : r.line);
      setRead(text);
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
  // pending: the result is for an older text. from: the text of the last result that parsed.
  return { shown, from, error, line, pending: read !== text };
}

/**
 * Full screen over the display while `full` is on, and back when the browser leaves it or Esc is pressed.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its effect 3 and its handlers 2 and 5; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function useFull(full: boolean, leave: () => void) {
  useEffect(() => {
    if (!full) return;
    document.documentElement.requestFullscreen?.().catch(() => {});
    const out = () => { if (!document.fullscreenElement) leave(); };
    // The model pane is off here, and an undo key would still reach its text and damage the next undo (spec 081 FR-014).
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
      if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) e.preventDefault();
    };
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
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule, its tab callback 4; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function StageTop({ shown, open, page, ui, full, onShow, onPage, onSize, onFull }: Bar & { open: Screen | null; page: boolean; onPage: () => void; onSize: (s: Size) => void; onFull: () => void }) {
  const counts = shown ? gapsByScreen(shown) : new Map<string, number>();
  return (
          <div className="stage__top" inert={full}>
            <div className="tabs">
              <button type="button" aria-pressed={!page && !open} onClick={() => onShow(null)}>All screens</button>
              {shown?.drawn.map((s) => {
                const n = counts.get(idOf(shown.drawn, s)) ?? 0;
                return (
                  <button type="button" key={idOf(shown.drawn, s)} aria-pressed={!page && open === s} onClick={() => onShow(idOf(shown.drawn, s))}>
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
                  <button type="button" key={s.id} className={`state${s.gap ? " is-gap" : ""}`} aria-pressed={ui.state === s.id} onClick={() => onShow(ui.screen, s.id)}>{s.label}</button>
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
 * - Cyclomatic Complexity (CC): 4 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 4.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Shown({ shown, open, page, ui, full, error, onShow, onPress, onLeave }: Bar & { shown: Result; open: Screen | null; page: boolean; error: string; onPress: (p: Part) => void; onLeave: () => void }) {
  return (
    <div className={error ? "is-stale" : ""}>
        {page ? (
          <iframe className="page" sandbox="" title={`frontline's wireframe page of ${ui.model}.dsl`} srcDoc={shown.html} />
        ) : (
          <Board shown={shown} screen={open && ui.screen} state={ui.state} size={ui.size} full={full} onOpen={(n) => onShow(n)} onPress={onPress} onLeave={onLeave} />
        )}
    </div>
  );
}

/** The page's header: the way home and to the docs, the examples, and the model pane's switch. */
function Top({ model, full, pane, onPick }: { model: string; full: boolean; pane: ReturnType<typeof useModelPane>; onPick: (model: string) => void }) {
  return (
    <>
      <a className="skip" href="#stage">Skip to the screens</a>
      <header className="top" inert={full}>
        <Link className="mark" to="/">
          <MarkIcon />
          frontline
        </Link>
        <Link className="top__docs" to="/docs/">Docs</Link>
        <h1 className="sr">frontline: the screens an eventline model states</h1>
        <Pick legend="Example model" name="model" values={MODELS.map((m) => [m, `${m}.dsl`])} value={model} onPick={onPick} />
        <button type="button" className="btn" aria-controls="model-pane" onClick={() => pane.hide(!pane.hidden)}>{pane.hidden ? "Show model" : "Hide model"}</button>
      </header>
    </>
  );
}

/**
 * The page: the example pick, the model, the screens stage and the coverage panel, with its place kept in the address.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 13 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 13.0 at full coverage; threshold <= 25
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
  const [said, setSaid] = useState("");
  const [target, setTarget] = useState<Target>({});
  const typed = useRef(false);
  const editor = useRef<EditorHandle>(null);
  // Each example's text as the visitor left it, until the page closes (spec 081 FR-016).
  const texts = useRef<Record<string, string>>({});
  const pane = useModelPane();
  const { shown, from, error, line, pending } = useRun(text, typed);
  const leave = useRef(() => setFull(false)).current;
  useFull(full, leave);
  useEffect(() => history.replaceState(history.state, "", writeAddress(ui)), [ui]);
  useEffect(() => { document.title = `${ui.model}.dsl - frontline`; }, [ui.model]);
  const open = shown?.drawn.find((s) => idOf(shown.drawn, s) === ui.screen) ?? null;
  const show = (screen: string | null, state = "normal", at: Target = {}) => { setPage(false); setSaid(""); setTarget(at); setUi((u) => ({ ...u, screen, state })); };
  const fixes = useFixes({
    text,
    shown: error || pending ? null : shown,
    editor,
    setText: (next, byHand) => { typed.current = byHand; setSaid(""); setText(next); },
    onShow: show,
  });
  const pick = (model: string) => { texts.current[ui.model] = text; fixes.clear(); setText(texts.current[model] ?? textOf(model)); show(null); setUi((u) => ({ ...u, model })); };
  return (
    <>
      <Top model={ui.model} full={full} pane={pane} onPick={pick} />
      <main
        className={`work${full ? " is-full" : ""}${pane.hidden ? " no-model" : ""}`}
        id="content"
        style={(pane.width ? { "--model-width": `${pane.width}px` } : {}) as React.CSSProperties}
      >
        <section className="stage" id="stage" tabIndex={-1} aria-label="Screens">
          <StageTop shown={shown} open={open} page={page} ui={ui} full={full} onShow={show} onPage={() => setPage(true)} onSize={(size) => setUi((u) => ({ ...u, size }))} onFull={() => setFull(true)} />
          <StateBar shown={shown} open={open && !page ? open : null} ui={ui} full={full} onShow={show} />
          {shown && <Shown shown={shown} open={open} page={page} ui={ui} full={full} error={error} onShow={show} onPress={(p) => setSaid(wouldRecord(shown.model, p))} onLeave={leave} />}
          <p className="say" role="status">{say(error, shown !== null, said)}</p>
        </section>
        <ModelPane name={ui.model} text={text} shown={shown} from={from} pending={pending} wrote={fixes.wrote} target={target} errorLine={line} pane={pane} off={full} onType={fixes.type} onShow={show} handle={editor} />
        {shown && <div inert={full} className="cover-wrap"><Coverage shown={shown} fixes={fixes} off={pending || error !== ""} error={error !== ""} errorLine={line} onFind={show} /></div>}
      </main>
    </>
  );
};

export default Frontline;
