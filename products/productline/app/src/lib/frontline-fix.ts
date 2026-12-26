// The corrective actions of frontline's app (spec 081): each writes a real line into a model anyone wrote, and the engine judges the
// result before it is kept. Pure and type-strippable, so test/frontline-fix.test.js runs it in node on the real engine.
import { runFrontline, type Screen, type Shown } from "./frontline.ts";
import { idOf } from "./frontline-view.ts";
import { editFor, edited, fixText, openGaps, partAt, type Edit, type Gap } from "./frontline-gaps.ts";

/** What the visitor asked for: a screen by name ("" for the engine's suggestion), no reader, words, or a leftover removed. */
export type Ask = { put: string } | { projection: true } | { words: string } | { remove: true };
export type Settled =
  | { ok: true; text: string; line: number; screen: string | null; wrote: number; opened: string[]; before: number; after: number }
  | { ok: false; copy: Copy[] };
/** A line the visitor writes or takes out by hand, and where. */
export interface Copy { where: string; line: string }
interface Step { gap: Gap; add: string }

/** The suggested screen the engine puts a gap's element on. */
export const suggestionFor = (drawn: Screen[], gap: Gap): Screen | undefined =>
  drawn.find((s) => !s.stated && s.parts.some((p) => p.kind === gap.kind && p.name === gap.element && p.line === gap.line));

/** The gaps the panel counts: the coverage findings and the other gaps. */
export const gapCount = (shown: Shown) => shown.counts.coverage + shown.counts.gaps;

const triggerFor = (screen: string, part: string) => `@trigger(type=ui, name="${screen}", part="${part}")`;

/**
 * What an action writes: one line for each part of a suggestion it accepts, or the one line it names.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs once per press)
 * - Complexity: O(g + s * p) where g, s, p = gaps, screens and parts
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: from test/frontline-fix.test.js, 94% of the file; target >= 80%
 * - CRAP Score: 7.0 at full coverage; threshold <= 15
 * - Caching: none
 */
function stepsFor(text: string, seen: Shown, gap: Gap, ask: Ask): Step[] {
  if ("remove" in ask) return [{ gap, add: "" }];
  if ("projection" in ask) return [{ gap, add: "@projection" }];
  if ("words" in ask) return [{ gap, add: ask.words }];
  if (ask.put) return [{ gap, add: triggerFor(ask.put, gap.element) }];
  const screen = suggestionFor(seen.drawn, gap);
  const gaps = openGaps(seen);
  return (screen?.parts ?? []).map((p, i) => ({
    gap: gaps.find((g) => /^un(offered|shown)/.test(g.rule) && g.kind === p.kind && g.element === p.name && g.line === p.line)!,
    add: screen!.copy![i],
  }));
}

// Finding messages cite lines, as in "(model.dsl:34-35)"; those move with every edit and are not what a finding says.
const words = (message: string) => message.replace(/:\d+(-\d+)?/g, "");
const findingsOf = (shown: Shown) => shown.findings.map((f) => `${f.kind} ${f.rule} ${words(f.message)}`);
function without(from: string[], these: string[]): string[] {
  const left = [...from];
  for (const x of these) if (left.includes(x)) left.splice(left.indexOf(x), 1);
  return left;
}

/** Every message, empty text and stated place the engine reads from the model, so an edit that hides one is seen. */
function factsOf(shown: Shown): Set<string> {
  const placed = shown.drawn.filter((s) => s.stated).flatMap((s) => s.parts.map((p) => `on ${s.name} ${p.kind} ${p.name} ${p.label}`));
  const said = shown.drawn.flatMap((s) => s.parts).flatMap((p) =>
    p.kind === "view" ? (p.empty === null ? [] : [`empty ${p.name} ${p.empty}`]) : p.refusals.filter((r) => r.message !== null).map((r) => `message ${p.name} ${r.code} ${r.message}`));
  return new Set([...placed, ...said, ...shown.noScreen.map((n) => `none ${n.name} ${n.by}`)]);
}

/**
 * Whether the edits did what their gaps asked and nothing else (spec 081 FR-003): the gaps are gone, no error is new, and every fact is still
 * read the same. Words and leftovers may not open or close any other finding.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs a few times per press)
 * - Complexity: O(k * g + f * f + p) where k, g, f, p = steps, gaps, findings and parts
 * - Cyclomatic Complexity (CC): 8 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: from test/frontline-fix.test.js, 94% of the file; target >= 80%
 * - CRAP Score: 8.0 at full coverage; threshold <= 15
 * - Caching: none
 */
function accepts(was: Shown, now: Shown, steps: Step[], moved: (line: number) => number): boolean {
  const open = new Set(openGaps(now).map((g) => `${g.key} ${g.line}`));
  if (steps.some(({ gap }) => open.has(`${gap.key} ${moved(gap.line)}`))) return false;
  if (now.counts.errors > was.counts.errors) return false;
  const facts = factsOf(now);
  // A read model that no one reads is on no screen, so its own empty text is the one fact that may go.
  const [{ gap, add }] = steps;
  const hidden = add === "@projection" ? `empty ${gap.element} ` : null;
  if ([...factsOf(was)].some((f) => !facts.has(f) && !(hidden && f.startsWith(hidden)))) return false;
  if (gap.rule === "unoffered-command" || gap.rule === "unshown-read-model") return true;
  const [before, after] = [findingsOf(was), findingsOf(now)];
  return !without(after, before).length && without(before, after).every((f) => f.startsWith(`coverage ${gap.rule} `) && f.includes(gap.name));
}

interface Written { text: string; seen: Shown; line: number }

/** The text with one edit for each step, when the engine accepts it, and its first changed line. The edits are all of one sort. */
function tryEdits(text: string, seen: Shown, steps: Step[], edits: Edit[]): Written | null {
  const next = edited(text, edits);
  const now = next === text ? null : runFrontline(next);
  if (!now?.ok) return null;
  const each = (next.split("\n").length - text.split("\n").length) / edits.length; // a line added, rewritten or gone
  const moved = (line: number) => line + each * edits.filter((e) => e.line < line).length;
  const top = edits.reduce((a, b) => (b.line < a.line ? b : a));
  return accepts(seen, now, steps, moved) ? { text: next, seen: now, line: top.add ? top.line + 1 : top.line } : null;
}

/** The places to try for a line, in order: after each line of a command, where one can fall inside its parameters or a comment. */
function placesFor(text: string, seen: Shown, { gap, add }: Step): Edit[] {
  const part = partAt(seen.drawn, gap);
  if (!part && gap.rule !== "stale-front-fact") return [];
  const first = editFor(text, seen.drawn, gap, add);
  if (!first.add || part?.kind !== "command") return [first];
  return Array.from({ length: part.endLine - part.line + 1 }, (_, i) => ({ ...first, line: part.line + i }));
}

/** One line written: the first place in the element that the engine accepts, or null when there is none. */
function write(text: string, seen: Shown, step: Step): Written | null {
  for (const e of placesFor(text, seen, step)) {
    const done = tryEdits(text, seen, [step], [e]);
    if (done) return done;
  }
  return null;
}

/** Every line of a suggestion at its first place, judged once: the usual case, and one engine run however many parts it has. */
function writeAll(text: string, seen: Shown, steps: Step[]): Written | null {
  const first = steps.flatMap((s) => placesFor(text, seen, s).slice(0, 1));
  return first.length === steps.length && steps.length > 1 ? tryEdits(text, seen, steps, first) : null;
}

/**
 * The model text with one action done, or the lines to copy when the engine accepts no place for one of them: never half of a suggestion.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs once per press; spec 081 FR-027 is 300 ms on the 10x model)
 * - Complexity: O(n), the engine's, when each line's first place holds; at worst O(k * l * n) where k, l, n = parts written, lines of an element and the model's size
 * - Cyclomatic Complexity (CC): 7 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: from test/frontline-fix.test.js, 94% of the file; target >= 80%
 * - CRAP Score: 7.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function settle(text: string, seen: Shown, gap: Gap, ask: Ask): Settled {
  const steps = stepsFor(text, seen, gap, ask);
  const whole = writeAll(text, seen, steps);
  let now: Written = whole ?? { text, seen, line: 0 };
  // One by one when that fails, each at the first place that holds. From the bottom up, so the lines the engine gave for the parts above still hold.
  for (const step of whole ? [] : [...steps].sort((a, b) => b.gap.line - a.gap.line)) {
    const next = write(now.text, now.seen, step);
    if (!next) return { ok: false, copy: steps.map((s) => copyOf(text, seen, s)) };
    now = next;
  }
  const said = (shown: Shown) => shown.findings.filter((f) => f.kind !== "finding").map((f) => words(f.message));
  return { ok: true, text: now.text, line: now.line, screen: suggestionFor(seen.drawn, gap)?.name ?? null, wrote: steps.length, opened: without(said(now.seen), said(seen)), before: gapCount(seen), after: gapCount(now.seen) };
}

// The engine reads only the first @front.message of a command, so a code goes inside the one that is there.
function copyOf(text: string, seen: Shown, { gap, add }: Step): Copy {
  const inside = `the @front.message(...) of ${gap.element || "its command"}`;
  if (gap.rule === "stale-front-fact") return { where: `Take out of ${inside}`, line: fixText(text, gap, "") || `${gap.name}="..."` };
  const line = fixText(text, gap, add);
  if (gap.rule !== "unmessaged-refusal") return { where: `Add under ${gap.element}`, line };
  const part = partAt(seen.drawn, gap);
  const has = part?.kind === "command" && part.refusals.some((r) => r.messageLine !== null);
  return has ? { where: `Add inside ${inside}`, line } : { where: `Add under ${gap.element}`, line: `@front.message(${line})` };
}

/** The screen and the state that show what a gap is about; no screen when the engine draws none for it. */
export function placeOf(shown: Shown, gap: Gap): { screen: string | null; state: string } {
  const on = shown.drawn.filter((s) => s.parts.some((p) => p.kind === gap.kind && p.line <= gap.line && gap.line <= p.endLine));
  const screen = on.find((s) => s.name === gap.screen) ?? on.find((s) => s.stated) ?? on[0];
  const state = { "unmessaged-refusal": `reject:${gap.name}`, "list-without-empty": `empty:${gap.name}` }[gap.rule as string] ?? "normal";
  return { screen: screen ? idOf(shown.drawn, screen) : null, state };
}

/** How many of the panel's gaps each screen has, by its id. A gap about an actor or the whole model is on no screen. */
export function gapsByScreen(shown: Shown): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string, n: number) => out.set(id, (out.get(id) ?? 0) + n);
  for (const g of openGaps(shown)) {
    const { screen } = placeOf(shown, g);
    if (screen) add(screen, 1);
  }
  // The engine lists a stated screen's typed ids among the other gaps, and gives them no screen there.
  // Two triggers can put one command on the screen twice; its gaps count once.
  for (const s of shown.drawn) if (s.stated) for (const p of new Map(s.parts.map((p) => [p.line, p])).values()) if (p.kind === "command") add(idOf(shown.drawn, s), p.gaps.length);
  return out;
}

/** The smallest change that turns one text into another, as the editor takes it: one step of the browser's undo. */
export function changeBetween(was: string, now: string): { from: number; to: number; insert: string } {
  let from = 0;
  while (from < was.length && was[from] === now[from]) from++;
  let end = 0;
  while (end < Math.min(was.length, now.length) - from && was[was.length - 1 - end] === now[now.length - 1 - end]) end++;
  return { from, to: was.length - end, insert: now.slice(from, now.length - end) };
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What the page says after an action: what it did, how the count moved, and the gaps it uncovered. */
export function wordsAfter(r: Extract<Settled, { ok: true }>, ask: Ask): string {
  const did = "remove" in ask ? "Removed the message" : `Wrote ${count(r.wrote, "line")}`;
  const more = r.opened.length > 3 ? `, and ${r.opened.length - 3} more` : "";
  const opened = r.opened.length ? ` ${count(r.opened.length, "new gap")}: ${r.opened.slice(0, 3).join("; ")}${more}.` : "";
  return `${did}. ${count(r.before, "gap")} before, ${r.after} now.${opened}`;
}
