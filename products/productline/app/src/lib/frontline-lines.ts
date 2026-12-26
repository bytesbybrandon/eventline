// What frontline's app shows beside the model's lines (spec 081 FR-018 to FR-022): which element a line belongs to, whether a screen
// covers it, and which lines the actions wrote. Pure and type-strippable, so test/frontline-lines.test.js runs it in node on the real engine.
import type { Part, Shown } from "./frontline.ts";
import { idOf } from "./frontline-view.ts";
import { openGaps } from "./frontline-gaps.ts";

/** ok: a stated screen covers the line. gap: a coverage finding is about it. */
export type Mark = "ok" | "gap";
export interface Run { from: number; to: number; mark: Mark }
type Drawn = Shown["drawn"];

const partsOf = (drawn: Drawn) => [...drawn].sort((a, b) => Number(b.stated) - Number(a.stated)).flatMap((s) => s.parts);
const holds = (p: Part, line: number) => p.line <= line && line <= p.endLine;

/** The element a line belongs to, when a screen draws it. */
export const elementAt = (drawn: Drawn, line: number): Part | undefined => partsOf(drawn).find((p) => holds(p, line));

/** The same element in a newer result: by kind and name, and the nearest one when two share them. */
export const sameElement = (drawn: Drawn, was: Part): Part | undefined =>
  partsOf(drawn)
    .filter((p) => p.kind === was.kind && p.name === was.name)
    .sort((a, b) => Math.abs(a.line - was.line) - Math.abs(b.line - was.line))[0];

/**
 * Each line's mark, by line number: an element no stated screen has is a gap on all its lines, any other finding on its own line.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (once per engine run)
 * - Complexity: O(l + g * p) where l, g, p = lines of the drawn elements, gaps and parts
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: 100% from test/frontline-lines.test.js; target >= 80%
 * - CRAP Score: 7.0 at full coverage; threshold <= 15
 * - Caching: by the caller, per engine result
 */
export function marksOf(shown: Shown): Mark[] {
  const marks: Mark[] = [];
  const mark = (from: number, to: number, as: Mark) => { for (let n = from; n <= to; n++) marks[n] = as; };
  for (const s of shown.drawn) if (s.stated) for (const p of s.parts) mark(p.line, p.endLine, "ok");
  for (const g of openGaps(shown)) {
    const whole = /^un(offered|shown)/.test(g.rule) && elementAt(shown.drawn, g.line);
    mark(g.line, whole ? whole.endLine : g.line, "gap");
  }
  return marks;
}

/** The marks as runs of lines in the text as it is now. `before` gives a line's number in the text the engine read. */
export function runsOf(marks: Mark[], before: (i: number) => number, count: number): Run[] {
  const out: Run[] = [];
  for (let i = 0; i < count; i++) {
    const mark = marks[before(i)];
    const last = out.at(-1);
    if (!mark) continue;
    if (last?.mark === mark && last.to === i) last.to = i + 1;
    else out.push({ from: i + 1, to: i + 1, mark });
  }
  return out;
}

/** The screen that has the element on a line, a stated one first, in the state of the refusal the line writes. */
export function placeAt(shown: Shown, line: number): { screen: string; name: string; state: string } | null {
  const part = elementAt(shown.drawn, line);
  if (!part) return null;
  const on = shown.drawn.filter((s) => s.parts.some((p) => p.kind === part.kind && p.line === part.line));
  const screen = on.find((s) => s.stated) ?? on[0];
  const refusal = part.kind === "command" && part.refusals.find((r) => r.line === line);
  return { screen: idOf(shown.drawn, screen), name: screen.name, state: refusal ? `reject:${refusal.code}` : "normal" };
}

/**
 * The lines one action wrote, by number, with those of the actions before it where they are now. An action adds, rewrites or takes out
 * single lines, so one look ahead tells which it was.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (once per press for each action that Undo can take back)
 * - Complexity: O(l) where l = lines
 * - Cyclomatic Complexity (CC): 8 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: 100% from test/frontline-lines.test.js; target >= 80%
 * - CRAP Score: 8.0 at full coverage; threshold <= 15
 * - Caching: by the caller
 */
export function wroteLines(was: string[], now: string[], earlier: number[]): number[] {
  const kept = new Set(earlier);
  const out: number[] = [];
  let i = 0;
  for (let j = 0; j < now.length; j++) {
    // Taken out: the old line is gone and the next one is here.
    if (now[j] !== was[i] && now[j] === was[i + 1] && now[j + 1] !== was[i]) i++;
    if (now[j] !== was[i]) {
      out.push(j + 1);
      if (now[j + 1] === was[i]) continue; // added, so the old line is still to come
    } else if (kept.has(i + 1)) out.push(j + 1);
    i++;
  }
  return out;
}
