// Where a sheet of masking film folds, and how far scrolling has pulled each one (spec 076 FR-013), from the mock's peel.js and landing.js.
// Pure numbers, so test/frontline-film.test.js runs it in node; src/hooks/use-peeling.ts measures the page and moves the film.

export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);

type Point = [number, number];

/** The part of a sheet's corners on one side of the fold, as a CSS polygon. */
function side(corners: Point[], over: (p: Point) => number): string {
  const out = corners.flatMap((a, i): Point[] => {
    const b = corners[(i + 1) % corners.length];
    const [sa, sb] = [over(a), over(b)];
    const cross: Point[] = sa * sb < 0 ? [[a[0] + ((b[0] - a[0]) * sa) / (sa - sb), a[1] + ((b[1] - a[1]) * sa) / (sa - sb)]] : [];
    return sa <= 0 ? [a, ...cross] : cross;
  });
  return out.length > 2 ? `polygon(${out.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})` : "polygon(0 0)";
}

/** How far the fold is from the top left corner, for a sheet w by h that is k off (0 is stuck down, 1 is gone) and comes away at `lean` radians. */
export const foldAt = (k: number, w: number, h: number, lean: number) => (w * Math.cos(lean) + h * Math.sin(lean)) * (1 - k);

/**
 * The custom properties landing.css draws a sheet from: what is still stuck (--kept), and what came loose (--loose) turned over the fold (--turn).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs per moving sheet per frame)
 * - Complexity: O(1), four corners
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, side's callback 3; target <= 12
 * - Branch Coverage: from test/frontline-film.test.js; target >= 80%
 * - CRAP Score: 3.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function fold(k: number, w: number, h: number, lean: number): Record<string, string> {
  const [dx, dy] = [Math.cos(lean), Math.sin(lean)];
  const at = foldAt(k, w, h, lean);
  const corners: Point[] = [[0, 0], [w, 0], [w, h], [0, h]];
  const past = ([x, y]: Point) => x * dx + y * dy - at;
  return {
    "--k": k.toFixed(4),
    "--at": `${at.toFixed(1)}px`,
    "--lean": `${Math.atan2(dx, -dy).toFixed(4)}rad`,
    "--kept": side(corners, past),
    "--loose": side(corners, (p) => -past(p)),
    "--turn": `matrix(${1 - 2 * dx * dx},${-2 * dx * dy},${-2 * dx * dy},${1 - 2 * dy * dy},${2 * at * dx},${2 * at * dy})`,
  };
}

/** One frame's step from k towards a goal; it lands when it is close, or at once when nothing may move. */
export function towards(k: number, goal: number, rate: number, ms: number, still: boolean): number {
  const next = k + (goal - k) * (1 - Math.exp((-rate * ms) / 1000));
  return still || Math.abs(goal - next) < 0.0008 ? goal : next;
}

export type Room = "still" | "tall" | "small"; // reduced motion; space for a stage that stays put; neither
/** How far a box is, all in CSS pixels: its top below the window's, its height, and the window's height. */
export interface Place { top: number; height: number; window: number }
const travelled = ({ top, height, window }: Place) => -top / (height - window);

/** One corner is loose from the start. */
export const REST = 0.075;
/** How far the first sheet should be off: by scrolling when the stage stays put, else once and for good. */
export const heroGoal = (room: Room, act: Place, gone: boolean, lift: number) =>
  room === "tall" ? Math.max(REST + lift, clamp(travelled(act) / 0.6)) : gone ? 1 : REST + lift;

/** How far scrolling has pulled sheet i of the wall: one after another while the wall stays put, or each as it nears the top. */
export function sheetPull(room: Room, i: number, wall: Place, tileTop: number): number {
  if (room === "still") return 0;
  if (room === "small") return clamp((wall.window * 0.38 - tileTop) / (wall.window * 0.36));
  return clamp((travelled(wall) - 0.08 - i * 0.19) / 0.19);
}

/** Whether the visitor has scrolled on past the question, so the example may answer it. */
export function passed(room: Room, act: Place, boxTop: number): boolean {
  if (room === "still") return false;
  return room === "tall" ? travelled(act) > 0.86 : boxTop < act.window * 0.25;
}
