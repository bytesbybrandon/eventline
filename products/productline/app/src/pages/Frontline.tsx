import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link } from "react-router-dom";
import type { EditorHandle } from "@/components/model/ModelEditor";
import { useFixes } from "@/hooks/use-fixes";
import { useBack } from "@/hooks/use-back";
import { download, useModels } from "@/hooks/use-models";
import type { Target } from "@/hooks/use-light";
import { useLook, type Look } from "@/hooks/use-look";
import { useModelPane } from "@/hooks/use-model-pane";
import { runFrontline, type Part, type Screen, type Shown as Result } from "@/lib/frontline";
import { gapsByScreen } from "@/lib/frontline-fix";
import { idOf, readAddress, statesOf, wouldRecord, writeAddress, type Address, type Level, type Size } from "@/lib/frontline-view";
import { CSS, readTokens, setBy } from "@/lib/frontline-design";
import { MOST, NEW, fileName, isTokens, type Models } from "@/lib/frontline-models";
import { MarkIcon } from "@/components/frontline/MarkIcon";
import { Board } from "@/components/frontline/Board";
import { Coverage } from "@/components/frontline/Coverage";
import { DropFile } from "@/components/frontline/DropFile";
import { ModelNotice } from "@/components/frontline/ModelNotice";
import { ModelsMenu } from "@/components/frontline/ModelsMenu";
import { ModelPane } from "@/components/frontline/ModelPane";
import { Pick } from "@/components/frontline/Pick";
import { WholePage } from "@/components/frontline/Design";
import { LevelPick, TokensNotice } from "@/components/frontline/Tokens";
import billingTokens from "@/examples/frontline/billing.tokens.json?raw";
import toolLibraryTokens from "@/examples/frontline/tool-library.tokens.json?raw";
import toolLibrary from "@/examples/frontline/tool-library.dsl?raw";
import billing from "@/examples/frontline/billing.dsl?raw";
import twitterPure from "@/examples/frontline/twitter-pure.dsl?raw";
import twitterUi from "@/examples/frontline/twitter-ui.dsl?raw";

// frontline's page (spec 075): the real version of the design mock's app, on frontline's real engine.

const EXAMPLES: Record<string, string> = { billing, "twitter-pure": twitterPure, "twitter-ui": twitterUi, "tool-library": toolLibrary };
const MODELS = Object.keys(EXAMPLES);
const TOKENS: Record<string, string> = { billing: billingTokens, "tool-library": toolLibraryTokens };
const TOO_LARGE = { ok: false, message: "This model is too large to draw", line: undefined } as const;
// The status line: the CLI's error, and that the screens shown are older when there are any; else what a pressed button would record.
// ModelNotice says that a model is too large.
const say = (error: string, kept: boolean, said: string) => (error === TOO_LARGE.message ? kept && "The screens are from the last version that was drawn." : error && kept ? `${error}. The screens are from the last version that parsed.` : error || said);

/**
 * Runs the engine on the text, at once for an example and 300 ms after typing stops, and keeps the last result that parsed.
 * A text over the limit for files is not run: at 988 kB the engine and the board hold the page for half a minute.
 * Marks pl:status and pl:painted after each run, for the keypress budget (e2e-frontline/budget.spec.ts).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view hook)
 * - Complexity: O(n) per run in the model's size
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its run effect 2, its timer 5 and its mark effect 2; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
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
      const r = text.length > MOST ? TOO_LARGE : runFrontline(text);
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
 * The stage's tabs (All screens, one per screen with its gap count, the engine's page), the size pick and Full screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 6 measured by ESLint's complexity rule, its tab callback 4; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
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
              <button type="button" aria-pressed={page} onClick={() => onPage()}>{ui.level === "design" ? "Design page" : "Wireframe page"}</button>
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
 * - Cyclomatic Complexity (CC): 8 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 8.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function StateBar({ shown, open, ui, look, full, error, onShow }: Bar & { open: Screen | null; look: Look; error: string }) {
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
              <span>{shown ? `${shown.drawn.length} screens for ${people} kinds of people. Open one to see its states.${ui.level === "design" && !look.theme ? " This is frontline's plain theme." : ""}` : error ? "No screens to show." : "Reading the model."}</span>
            )}
          </div>
  );
}

/**
 * What the stage shows once a model has parsed: the engine's page or the board, in either level, faded while the text does not parse.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render, plus the board's
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function Shown({ shown, open, page, ui, look, base, full, error, onShow, onPress, onLeave }: Bar & { shown: Result; open: Screen | null; page: boolean; look: Look; base: string; error: string; onPress: (p: Part) => void; onLeave: () => void }) {
  const drawn = ui.level === "design";
  const design = useMemo(() => (drawn ? { theme: look.theme, base } : null), [drawn, look.theme, base]);
  return (
    <div className={error ? "is-stale" : ""}>
        {drawn && <style>{CSS}</style>}
        {page ? (
          <WholePage shown={shown} design={drawn} theme={look.theme} />
        ) : (
          <Board shown={shown} screen={open && ui.screen} state={ui.state} size={ui.size} full={full} design={design} onOpen={(n) => onShow(n)} onPress={onPress} onLeave={onLeave} />
        )}
    </div>
  );
}

/** The page's header: the way home and to the docs, the models, the model pane's switch, and the level of detail. */
function Top({ models, full, pane, level, look, onLevel, onLeave, onPick, onFiles, onDelete }: { models: Models; full: boolean; pane: ReturnType<typeof useModelPane>; level: Level; look: Look; onLevel: (l: Level) => void; onLeave: (e: React.MouseEvent) => void; onPick: (at: string) => void; onFiles: (files: File[]) => void; onDelete: (id: string) => void }) {
  return (
    <>
      <a className="skip" href="#stage">Skip to the screens</a>
      <header className="top" inert={full}>
        <Link className="mark" to="/" onClick={onLeave}>
          <MarkIcon />
          frontline
        </Link>
        <Link className="top__docs" to="/docs/" onClick={onLeave}>Docs</Link>
        <h1 className="sr">frontline: the screens an eventline model states</h1>
        <ModelsMenu models={models} examples={MODELS} onPick={onPick} onFiles={onFiles} onDelete={onDelete} />
        <button type="button" className="btn" aria-controls="model-pane" onClick={() => pane.hide(!pane.hidden)}>{pane.hidden ? "Show model" : "Hide model"}</button>
        <LevelPick level={level} look={look} models={models} onLevel={onLevel} onFiles={onFiles} />
      </header>
    </>
  );
}

/**
 * The page: the models menu, the model, the screens stage and the coverage panel, with its place kept in the address.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 15 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 15.0 at full coverage; threshold <= 25
 * - Caching: none
 */
const Frontline = () => {
  const [ui, setUi] = useState<Address>(() => readAddress(location.search));
  const models = useModels(EXAMPLES, TOKENS, ui.model);
  const { at, name, text, key, example } = models.view;
  const look = useLook(models.view.tokens);
  const [page, setPage] = useState(false);
  const [full, setFull] = useState(false);
  const [said, setSaid] = useState("");
  const [target, setTarget] = useState<Target>({});
  const typed = useRef(false);
  const editor = useRef<EditorHandle>(null);
  const pane = useModelPane();
  const { shown, from, error, line, pending } = useRun(text, typed);
  const leave = useRef(() => setFull(false)).current;
  useFull(full, leave);
  useEffect(() => history.replaceState(history.state, "", writeAddress({ ...ui, model: at })), [ui, at]);
  useEffect(() => { document.title = `${name}.dsl - frontline`; }, [name]);
  const open = shown?.drawn.find((s) => idOf(shown.drawn, s) === ui.screen) ?? null;
  const show = (screen: string | null, state = "normal", at: Target = {}) => { setPage(false); setSaid(""); setTarget(at); setUi((u) => ({ ...u, screen, state })); };
  const fixes = useFixes({
    text,
    shown: error || pending ? null : shown,
    editor,
    setText: (next, byHand) => { typed.current = byHand; mine.current = next; setSaid(""); models.type(next); },
    onShow: show,
  });
  // Another model, or another tab's text for this one: the actions' Undo would write an older text over it.
  const mine = useRef(text);
  const { clear } = fixes;
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key && mine.current === text) return;
    seen.current = key;
    mine.current = text;
    clear();
  }, [key, text, clear]);
  // The text on the page would be lost: it is not kept, or another tab holds another one (spec 082 FR-012).
  // A change is saved half a second later, so it is saved now to learn whether it can be.
  const sure = () => { models.flush(); return !models.atRisk() || confirm(`${name} is not kept with your last changes. Leave it anyway?`); };
  useBack(sure, () => history.replaceState(history.state, "", writeAddress({ ...ui, model: at }) + location.hash));
  const swap = (open: () => void) => { if (!sure()) return false; const was = models.view.key; open(); if (models.view.key !== was) show(null); return true; };
  // The focus moves before the press ends (flushSync): a frame later, it would take the words of a person who already types elsewhere.
  const pick = (to: string) => { if (flushSync(() => swap(() => models.pick(to))) && to === NEW && !pane.hidden) document.querySelector<HTMLInputElement>("#model-name")!.select(); };
  const setLevel = (level: Level) => setUi((u) => ({ ...u, level }));
  const files = async (chosen: File[]) => {
    const read = await Promise.all(chosen.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.slice(0, MOST + 1).arrayBuffer().catch(() => new ArrayBuffer(0))) })));
    let took = false;
    const add = () => { took = models.add(read); };
    if (read.every(isTokens)) add(); // the model stays open
    else swap(add);
    if (!took) return;
    look.setPlain(false);
    setLevel("design");
    setSaid(setBy(readTokens(models.view.tokens!)));
  };
  const drop = useRef(files);
  drop.current = files;
  const onFiles = useRef((chosen: File[]) => void drop.current(chosen)).current;
  const remove = (id: string) => {
    if (id === at && !sure()) return;
    const was = key;
    flushSync(() => {
      models.remove(id);
      if (models.view.key !== was) show(null);
    });
    document.getElementById("undo-delete")?.focus();
  };
  // Undo goes away with its message, so the focus goes to the menu.
  const restore = () => { if (swap(models.restore)) document.querySelector<HTMLElement>(".models__button")!.focus(); };
  const save = () => download(fileName(name), text);
  return (
    <>
      <Top models={models} full={full} pane={pane} level={ui.level} look={look} onLevel={setLevel} onLeave={(e) => { if (!sure()) e.preventDefault(); }} onPick={pick} onFiles={onFiles} onDelete={remove} />
      {!full && <DropFile onFiles={onFiles} />}
      <main
        className={`work${full ? " is-full" : ""}${pane.hidden ? " no-model" : ""}`}
        id="content"
        style={(pane.width ? { "--model-width": `${pane.width}px` } : {}) as React.CSSProperties}
      >
        <section className="stage" id="stage" tabIndex={-1} aria-label="Screens">
          <StageTop shown={shown} open={open} page={page} ui={ui} full={full} onShow={show} onPage={() => setPage(true)} onSize={(size) => setUi((u) => ({ ...u, size }))} onFull={() => setFull(true)} />
          <StateBar shown={shown} open={open && !page ? open : null} ui={ui} look={look} full={full} error={error} onShow={show} />
          {shown && <Shown shown={shown} open={open} page={page} ui={ui} look={look} base={writeAddress({ ...ui, model: at, screen: null, state: "normal" })} full={full} error={error} onShow={show} onPress={(p) => setSaid(wouldRecord(shown.model, p))} onLeave={leave} />}
          {text.trim() === "" && <p className="blank">This model is empty. Paste or type an eventline model beside this, open a .dsl file, or pick an example from the menu.</p>}
          <div className="says">
            <ModelNotice models={models} onDownload={save} onRestore={restore}><TokensNotice models={models} /></ModelNotice>
            <p className="say" role="status">{say(error, shown !== null, said)}</p>
          </div>
        </section>
        <ModelPane name={name} example={example} id={key} onName={models.rename} onDownload={save} text={text} shown={shown} from={from} pending={pending} wrote={fixes.wrote} target={target} errorLine={line} pane={pane} off={full} onType={fixes.type} onShow={show} handle={editor} />
        {shown && <div inert={full} className="cover-wrap"><Coverage shown={shown} fixes={fixes} off={pending || error !== ""} error={error !== ""} errorLine={line} onFind={show} /></div>}
      </main>
    </>
  );
};

export default Frontline;
