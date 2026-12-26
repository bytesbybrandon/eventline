import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { gapsByScreen } from "@/lib/frontline-fix";
import { SIZES, idOf, type Size } from "@/lib/frontline-view";
import type { Part, Shown } from "@/lib/frontline";
import type { Theme } from "@/lib/frontline-design";
import { Design } from "@/components/frontline/Design";
import { Screen } from "@/components/frontline/Screen";

// The board (spec 075 FR-009): every screen laid out at its device's size and scaled down to fit, never up, as the mock's fit() does.

const stacked = () => matchMedia("(max-width: 1150px)").matches; // frontline.css stacks the panels here, and the page scrolls

/**
 * Sets --w, --h and --s (and --thumb on the thumbnails) on the board, and says the scale of one open screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per resize
 * - Cyclomatic Complexity (CC): 6 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 6.0 at full coverage; threshold <= 25
 * - Caching: none
 */
function fit(board: HTMLElement, size: Size, full: boolean): string {
  const { w, h, thumb } = SIZES[size];
  const set = (name: string, value: string) => board.style.setProperty(name, value);
  set("--w", `${w}px`);
  set("--h", `${h}px`);
  const one = board.querySelector(".one");
  if (!one) {
    const width = Math.min(thumb, board.clientWidth);
    set("--thumb", `${width}px`);
    set("--s", String((width - 2) / w));
    return "";
  }
  if (full) return "";
  const stage = board.closest(".stage") as HTMLElement;
  const above = one.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop;
  const tall = stacked() ? innerHeight - 100 : stage.clientHeight - above - 40;
  const s = Math.min(1, (board.clientWidth - 42) / w, Math.max(0.5, tall / h)); // 42: the guides and the border
  set("--s", String(s));
  const view = one.querySelector(".view")!;
  return `${w} × ${h}${s < 1 ? ` at ${Math.round(s * 100)}%` : ""}${view.scrollHeight > view.clientHeight + 1 ? ", scroll it to see the rest" : ""}`;
}

interface Props {
  shown: Shown;
  screen: string | null;
  state: string;
  size: Size;
  full: boolean;
  /** The full design's look, or null for the wireframe. */
  design: { theme: Theme | null; base: string } | null;
  onOpen: (name: string) => void;
  onPress: (p: Part) => void;
  onLeave: () => void;
}

/**
 * The thumbnails of every screen, or one screen at its device's size, and the way out of full screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule, its thumbnail callback 6; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function Board({ shown, screen, state, size, full, design, onOpen, onPress, onLeave }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState("");
  useLayoutEffect(() => {
    const board = ref.current!;
    const refit = () => setScale(fit(board, size, full));
    refit();
    const watch = new ResizeObserver(refit);
    watch.observe(board.closest(".stage")!);
    return () => watch.disconnect();
  }, [size, full, screen, shown, state, design]);
  const level = design !== null;
  // Another screen starts at its top, and a chosen state scrolls to what it changed, as the mock's seekState() (spec 081 FR-024).
  useLayoutEffect(() => {
    ref.current!.closest(".stage")!.scrollTop = 0;
    ref.current!.querySelector(".one .view")?.scrollTo(0, 0);
  }, [screen]);
  useLayoutEffect(() => {
    if (state !== "normal") ref.current!.querySelector(".one [data-said]")?.scrollIntoView({ block: "nearest" });
  }, [size, full, screen, state, level]);
  const id = (s: (typeof shown.drawn)[number]) => idOf(shown.drawn, s);
  const usedBy = (s: (typeof shown.drawn)[number]) => shown.screens[shown.drawn.indexOf(s)].used_by || "who reads it not stated";
  const open = shown.drawn.find((s) => id(s) === screen);
  // Each screen's own address, so that a link of the design also opens in a new tab.
  const base = design?.base;
  const hrefs = useMemo(() => new Map(shown.result.screens.map((s, i) => [s, `${base}&screen=${encodeURIComponent(idOf(shown.drawn, shown.drawn[i]))}`])), [shown, base]);
  const draw = (s: (typeof shown.drawn)[number], st: string) => design ? <Design shown={shown} at={shown.drawn.indexOf(s)} state={st} theme={design.theme} hrefs={hrefs} onGo={onOpen} onPress={onPress} /> : <Screen screen={s} all={shown.drawn} system={shown.system} state={st} coverage={shown.coverage} onGo={onOpen} onPress={onPress} />;
  if (!open) {
    const counts = gapsByScreen(shown);
    return (
      <div ref={ref} className="board">
        <div className="all">
          {shown.drawn.map((s) => {
            const gaps = counts.get(id(s)) ?? 0;
            return (
              <figure key={id(s)} className={`thumb${s.stated ? "" : " is-suggested"}`}>
                <figcaption className="cap">
                  <button type="button" className="open" onClick={() => onOpen(id(s))}>{s.name}</button>
                  <span>{usedBy(s)}</span>
                  {!s.stated ? <em>Suggested</em> : gaps > 0 && <em>{gaps} {gaps === 1 ? "gap" : "gaps"}</em>}
                </figcaption>
                <div className="sheet" inert><div className="view">{draw(s, "normal")}</div></div>
              </figure>
            );
          })}
        </div>
      </div>
    );
  }
  const copy = open.copy ?? [];
  return (
    <div ref={ref} className="board">
      <div className="cap">
        <b>{open.name}</b>
        <span>{usedBy(open)} sees this</span>
        <span>{scale}</span>
        {!open.stated && <em>Suggested: no line in the model names this screen yet</em>}
      </div>
      {copy.length > 0 && (
        <ul className="copy" aria-label="The @trigger lines to copy into the model">
          {copy.map((c) => <li key={c}>{c}</li>)}
        </ul>
      )}
      <div className="one guides">
        <div className="sheet">
          <div className="view" tabIndex={0} role="region" aria-label={open.name}>{draw(open, state)}</div>
        </div>
        {full && <button type="button" className="btn btn--ink leave" onClick={onLeave} autoFocus>Exit full screen</button>}
      </div>
    </div>
  );
}
