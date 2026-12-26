import { useLayoutEffect, useMemo, useRef } from "react";
import { FILE, type EngineScreen, type Part, type Shown } from "@/lib/frontline";
import { drawPage, drawScreen, type Theme } from "@/lib/frontline-design";

// The full design (spec 083): the engine's own HTML and CSS, placed on the page. The engine escapes every text of the model and writes each
// token out again itself, so nothing of a file is markup here (spec 080 FR-022).

/** What the state changed on a screen, for the board to scroll to: the part's place in the list, and what to look for in it. */
function saidBy(parts: Part[], state: string): [number, string] {
  const [kind, name] = [state.slice(0, state.indexOf(":")), state.slice(state.indexOf(":") + 1)];
  if (kind === "reject") return [parts.findIndex((p) => p.kind === "command" && p.refusals.some((r) => r.code === name)), ".g-error, .f-film"];
  return [parts.findIndex((p) => p.kind === "view" && p.name === name), kind === "lag" ? ".g-lag" : ".g-empty, .f-film"];
}

interface Props { shown: Shown; at: number; state: string; theme: Theme | null; hrefs: Map<EngineScreen, string>; onGo: (screen: string) => void; onPress: (p: Part) => void }

/**
 * One screen as people would see it. Its links are the app's own addresses and open in the app, its command buttons say what they would
 * record, and each part gets its line for the light.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(p + n) per drawing where p, n = the screen's parts and links
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its click handler 6 and its effect 5; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: the HTML, per engine result, state, theme and address
 */
export function Design({ shown, at, state, theme, hrefs, onGo, onPress }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const went = useRef(false);
  const { parts } = shown.drawn[at];
  const html = useMemo(() => ({ __html: drawScreen(shown.result, { screen: shown.result.screens[at], state, theme, to: (s) => hrefs.get(s)! }) }), [shown, at, state, theme, hrefs]);
  useLayoutEffect(() => {
    const drawn = [...root.current!.querySelectorAll<HTMLElement>(".g-part")];
    drawn.forEach((el, i) => { el.dataset.line = String(parts[i].line); });
    const [i, what] = saidBy(parts, state);
    drawn[i]?.querySelector(what)?.setAttribute("data-said", "");
    // The pressed link went away with the old screen, so the focus goes to the one for the new screen.
    if (went.current) root.current!.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    went.current = false;
  }, [html, parts, state]);
  const click = (e: React.MouseEvent) => {
    const el = (e.target as Element).closest<HTMLElement>("a, .g-form .g-btn");
    if (el instanceof HTMLAnchorElement) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // a new tab or window, as for any link
      e.preventDefault();
      went.current = true;
      onGo(new URLSearchParams(el.search).get("screen")!);
    } else if (el) onPress(parts[[...root.current!.querySelectorAll(".g-part")].indexOf(el.closest(".g-part")!)]);
  };
  return <div ref={root} className="drawn" onClick={click} dangerouslySetInnerHTML={html} />;
}

/** The engine's whole page, in a frame that runs no script: the wireframe's, or the design's with its flows to click through.
 *  The base keeps the page's own # links in the frame, where they would else be links to the app. */
export function WholePage({ shown, design, theme }: { shown: Shown; design: boolean; theme: Theme | null }) {
  const html = useMemo(() => (design ? drawPage(shown.result, { file: FILE, theme, tokens: "tokens.json" }) : shown.html), [shown, design, theme]);
  return <iframe className="page" sandbox="" title={`frontline's ${design ? "design" : "wireframe"} page of this model`} srcDoc={html.replace("<head>", '<head><base href="about:srcdoc">')} />;
}
