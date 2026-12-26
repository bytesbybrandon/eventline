// From a box of the drawing to its lines and back (spec 078 FR-020, FR-022), as eventline's playground does,
// and the lit lines while the text is ahead of the drawing, as productline's mock does.
export type Range = [from: number, to: number];

/** A box of the drawing; a repeat of another box is not one. */
export interface Box {
  id: string;
  kind: string;
  label: string;
  /** The engine's own lines for it, none for an event. */
  lines: Range[];
}

const inside = (n: number, ranges: Range[]) => ranges.some(([from, to]) => from <= n && n <= to);
const lineAt = (text: string, at: number) => text.slice(0, at).split("\n").length;

/** The text with its block comments blanked, its lines kept. */
const uncommented = (text: string, comments: [number, number][]) =>
  comments.reduce((t, [a, b]) => t.slice(0, a) + t.slice(a, b).replace(/[^\n]/g, " ") + t.slice(b), text);

const whole = (name: string) => `(?<![\\w-])${name.replace(/[.*+?^|()[\]\\{}$]/g, "\\$&")}(?![\\w-])`;

/**
 * The lines of a box: the engine's, or for an event every line of code that writes its name.
 *
 * # Performance & Risk Budget
 * - Tier: P1
 * - Complexity: O(T) for an event where T = text length, O(1) otherwise
 * - Cyclomatic Complexity (CC): 3, and 4 in its loop, measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/board-lines.test.ts; target >= 80%
 * - CRAP Score: 4.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function linesOf(box: Box, text: string, comments: [number, number][]): Range[] {
  if (box.lines.length || box.kind !== "event") return box.lines;
  const name = new RegExp(whole(box.label));
  const out: Range[] = [];
  uncommented(text, comments).split("\n").forEach((line, i) => {
    if (!name.test(line.replace(/\/\/.*$/, ""))) return;
    const last = out.at(-1);
    if (last && last[1] === i) last[1] = i + 1;
    else out.push([i + 1, i + 1]);
  });
  return out;
}

/** The event whose name the caret is on, if the drawing has it. */
function eventAt(boxes: Box[], text: string, caret: number): string | null {
  const word = /[\w-]*$/.exec(text.slice(0, caret))![0] + /^[\w-]*/.exec(text.slice(caret))![0];
  return boxes.find((b) => b.id === `evt:${word}`)?.id ?? null;
}

/** The smallest statement around a line, if the drawing has it. A processor wins over an implied read model on the same lines. */
export function statementAt(boxes: Box[], n: number): string | null {
  const size = (b: Box) => Math.min(...b.lines.filter((r) => inside(n, [r])).map(([from, to]) => to - from));
  const around = boxes.filter((b) => b.kind !== "actor" && b.kind !== "external" && inside(n, b.lines));
  return around.reduce<Box | null>((a, b) => (!a || size(b) < size(a) || (size(b) === size(a) && b.kind === "policy") ? b : a), null)?.id ?? null;
}

/**
 * The box at the caret: an event on its name, an actor on the line that declares it, else the smallest statement around it.
 *
 * # Performance & Risk Budget
 * - Tier: P1
 * - Complexity: O(T + B) where T, B = text length and boxes
 * - Cyclomatic Complexity (CC): 8 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/board-lines.test.ts; target >= 80%
 * - CRAP Score: 8.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function boxAt(boxes: Box[], text: string, caret: number, actors: { name: string; line: number }[] = []): string | null {
  const event = eventAt(boxes, text, caret);
  if (event) return event;
  const n = lineAt(text, caret);
  const best = statementAt(boxes, n);
  if (best) return best;
  const actor = actors.find((a) => a.line === n)?.name;
  return (actor && boxes.find((b) => b.kind === "actor" && b.label === actor)?.id) || null;
}

/** Finds each line's number in the text that was drawn: lines above and below the change keep theirs, changed ones take the first. */
export function lineBefore(now: string[], was: string[]): (i: number) => number {
  const most = Math.min(now.length, was.length);
  let top = 0;
  while (top < most && now[top] === was[top]) top++;
  let end = 0;
  while (end < most - top && now[now.length - 1 - end] === was[was.length - 1 - end]) end++;
  return (i) => (i < top ? i + 1 : i >= now.length - end ? i + 1 + was.length - now.length : top + 1);
}

/** The numbers of the lines to light in the text as it is now, from ranges in the text that was drawn. */
export function litLines(ranges: Range[], now: string, was: string): number[] {
  if (!ranges.length) return [];
  const rows = now.split("\n");
  const before = lineBefore(rows, was.split("\n"));
  return rows.flatMap((_, i) => (inside(before(i), ranges) ? [i + 1] : []));
}

/** The box to keep selected after a redraw: itself, or the one that took its place when only its name was retyped. */
export function renamed(was: Box[], now: Box[], id: string): string | null {
  if (now.some((b) => b.id === id)) return id;
  const kind = was.find((b) => b.id === id)?.kind;
  const missing = (a: Box[], b: Box[]) => a.filter((x) => x.kind === kind && !b.some((y) => y.id === x.id)).map((x) => x.id);
  const at = missing(was, now).indexOf(id);
  return at < 0 ? null : (missing(now, was)[at] ?? null);
}

/** A line in parts, each with whether it is the name itself. */
export function splitName(line: string, name: string): [string, boolean][] {
  if (!name) return [[line, false]];
  return line
    .split(new RegExp(`(${whole(name)})`))
    .filter(Boolean)
    .map((part) => [part, part === name]);
}
