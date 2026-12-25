import { useLayoutEffect, useRef, useState } from "react";
import { SIZES, gapsOn, type Size } from "@/lib/frontline-view";
import type { Shown } from "@/lib/frontline";
import { Screen } from "@/components/frontline/Screen";

// The board (spec 075 FR-009): every screen laid out at its device's size and scaled down to fit, never up, as the mock's fit() does.

const stacked = () => matchMedia("(max-width: 1150px)").matches; // frontline.css stacks the panels here, and the page scrolls

/**
 * Sets --w, --h and --s (and --thumb on the thumbnails) on the board, and says the scale of one open screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per resize
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 5.0 at full coverage; threshold <= 25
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
  return `${w} × ${h}${s < 1 ? ` at ${Math.round(s * 100)}%` : ""}`;
}

interface Props {
  shown: Shown;
  screen: string | null;
  state: string;
  size: Size;
  full: boolean;
  onOpen: (name: string) => void;
  onLeave: () => void;
}

/**
 * The thumbnails of every screen, or one screen at its device's size, and the way out of full screen.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(s) per render where s = screens
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule, its thumbnail callback 7; target <= 15
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 7.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function Board({ shown, screen, state, size, full, onOpen, onLeave }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState("");
  useLayoutEffect(() => {
    const board = ref.current!;
    const refit = () => setScale(fit(board, size, full));
    refit();
    const watch = new ResizeObserver(refit);
    watch.observe(board.closest(".stage")!);
    return () => watch.disconnect();
  }, [size, full, screen, shown]);
  const rows = new Map(shown.screens.map((r) => [r.name, r]));
  const open = shown.drawn.find((s) => s.name === screen);
  const copyOf = (name: string) => shown.copy.filter((c) => c.screen === name);
  const draw = (s: (typeof shown.drawn)[number], st: string) => <Screen screen={s} all={shown.drawn} system={shown.system} state={st} onGo={onOpen} />;
  if (!open) {
    return (
      <div ref={ref} className="board">
        <div className="all">
          {shown.drawn.map((s) => {
            const gaps = gapsOn(shown.coverage, s);
            return (
              <figure key={s.name} className={`thumb${s.stated ? "" : " is-suggested"}`}>
                <figcaption className="cap">
                  <button type="button" className="open" onClick={() => onOpen(s.name)}>{s.name}</button>
                  <span>{rows.get(s.name)?.used_by || "who reads it not stated"}</span>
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
  const copy = copyOf(open.name);
  return (
    <div ref={ref} className="board">
      <div className="cap">
        <b>{open.name}</b>
        <span>{rows.get(open.name)?.used_by || "who reads it not stated"} sees this</span>
        <span>{scale}</span>
        {!open.stated && <em>Suggested: no line in the model names this screen yet</em>}
      </div>
      {copy.length > 0 && (
        <ul className="copy" aria-label="The @trigger lines to copy into the model">
          {copy.map((c) => <li key={c.trigger}>{c.trigger}</li>)}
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
