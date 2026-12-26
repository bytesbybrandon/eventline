// What the landing page decides (spec 076 FR-008): which gaps the engine reports, the words for each, and what an answer does to the
// model text. Pure and type-strippable, so test/frontline-gaps.test.js runs it in node on the real engine.
import type { CoverageItem, Part, Screen } from "./frontline.ts";

export type Rule = "unoffered-command" | "unshown-read-model" | "unmessaged-refusal" | "list-without-empty" | "stale-front-fact";
type Kind = Part["kind"];
export interface Gap {
  key: string;
  rule: Rule;
  // The refusal code, or the element when the gap is about the whole element.
  name: string;
  element: string;
  kind: Kind;
  actor: string;
  line: number;
  // The stated screen the finding names, when it names one.
  screen?: string;
}
interface Seen { drawn: Screen[]; coverage: CoverageItem[] }
/** What the visitor settled, by gap key: a refusal's or an empty list's words, a whole @trigger line, or "" to drop a leftover. */
export type Answers = Readonly<Record<string, string>>;

const KIND: Record<Rule, Kind> = {
  "unoffered-command": "command", "unshown-read-model": "view", "unmessaged-refusal": "command", "list-without-empty": "view", "stale-front-fact": "command",
};

/** A named part of the model as the engine drew it, on a stated screen when there is one. */
export function partOf(drawn: Screen[], kind: Kind, name: string): Part | undefined {
  const all = [...drawn].sort((a, b) => Number(b.stated) - Number(a.stated)).flatMap((s) => s.parts);
  return all.find((p) => p.kind === kind && p.name === name);
}

/** The part a gap is about, by the lines it was read from, since two elements can share a name. */
export const partAt = (drawn: Screen[], gap: Pick<Gap, "kind" | "line" | "element">): Part | undefined => {
  const here = drawn.flatMap((s) => s.parts).filter((p) => p.kind === gap.kind && p.line <= gap.line && gap.line <= p.endLine);
  return here.find((p) => p.name === gap.element) ?? here[0];
};

// The command a refusal or a message line belongs to: the engine gives the page the line, as the CLI's JSON does, and not the command.
const commandAt = (drawn: Screen[], line: number) =>
  drawn.flatMap((s) => s.parts).find((p) => p.kind === "command" && p.line <= line && line <= p.endLine)?.name ?? "";

/**
 * The coverage findings of one engine result as gaps, in the engine's order.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key in the landing page's message box, on one model of about 100 lines)
 * - Complexity: O(g * p) where g, p = gaps and parts
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: from test/frontline-gaps.test.js; target >= 80%
 * - CRAP Score: 5.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function openGaps({ drawn, coverage }: Seen): Gap[] {
  return coverage.flatMap((item) => item.entries.map((e) => {
    const rule = item.id as Rule;
    const line = e.line ?? 0;
    const element = e.name ?? commandAt(drawn, line);
    const name = e.code ?? element;
    return { key: `${rule}:${name}`, rule, name, element, kind: KIND[rule], actor: e.actor ?? "", line, ...(e.screen && { screen: e.screen }) };
  }));
}

/** The example answers for src/examples/frontline/tool-library.dsl, one per gap it leaves. */
export const EXAMPLE_ANSWERS: Answers = {
  "unmessaged-refusal:LOAN_LIMIT": "You already have three tools. Bring one back to reserve another.",
  "unoffered-command:reportDamage": '@trigger(type=ui, name="FrontDeskPage", part="Damage form")',
  "stale-front-fact:TOOL_BOOKED": "",
  "list-without-empty:RepairQueue": "Nothing is waiting for a repair.",
  "unshown-read-model:MemberStanding": '@trigger(type=ui, name="MyLoansPage", part="Standing")',
};

// An annotation is one line, and front.js reads a backslash as "take the next character as it is".
const quote = (s: string) => `"${s.trim().replace(/\s+/g, " ").replace(/["\\]/g, (c) => `\\${c}`)}"`;
const PAIR = String.raw`[A-Z][A-Z0-9_]*\s*=\s*"(?:[^"\\]|\\.)*"`;
const MESSAGE = new RegExp(String.raw`@front\.message\((\s*${PAIR}(?:\s*,\s*${PAIR})*\s*)\)`);
const pairsOf = (line: string) => (MESSAGE.exec(line)?.[1] ?? "").match(new RegExp(PAIR, "g")) ?? [];
const names = (code: string) => (pair: string) => pair.split("=")[0].trim() === code;
const withPairs = (line: string, pairs: string[]) => line.replace(MESSAGE, () => (pairs.length ? `@front.message(${pairs.join(", ")})` : ""));

/** What an answer writes, or for a leftover what it takes away, as it reads in the model. */
export function fixText(text: string, gap: Gap, answer: string): string {
  if (gap.rule === "stale-front-fact") return pairsOf(text.split("\n")[gap.line - 1]).find(names(gap.name)) ?? "";
  if (gap.rule === "unmessaged-refusal") return `${gap.name}=${quote(answer)}`;
  if (gap.rule === "list-without-empty") return `@front.empty(${quote(answer)})`;
  return answer;
}

// One change to the text: a line rewritten in place, or a new line after it.
export interface Edit { line: number; change?: (was: string) => string; add?: string }

/**
 * The edit that settles one gap, placed by the engine's own lines: a new line under a command goes after its first line.
 * That place is right for the landing page's model; frontline-fix.ts tries the next ones on a model anyone wrote.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (as openGaps)
 * - Complexity: O(p) where p = parts, plus the edited line
 * - Cyclomatic Complexity (CC): 5 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: from test/frontline-gaps.test.js; target >= 80%
 * - CRAP Score: 5.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function editFor(text: string, drawn: Screen[], gap: Gap, answer: string): Edit {
  if (gap.rule === "stale-front-fact") return { line: gap.line, change: (was) => withPairs(was, pairsOf(was).filter((p) => !names(gap.name)(p))) };
  const part = partAt(drawn, gap)!;
  const fix = fixText(text, gap, answer);
  if (part.kind === "view") return { line: part.endLine, add: fix };
  if (gap.rule === "unoffered-command") return { line: part.line, add: fix };
  const line = part.refusals.find((r) => r.code === gap.name)!.messageLine;
  return line === null ? { line: part.line, add: `@front.message(${fix})` } : { line, change: (was) => withPairs(was, [...pairsOf(was), fix]) };
}

/**
 * The model text with the answers in it. It always starts from the text the engine read for `seen`, so an answer taken back leaves no trace.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (as openGaps)
 * - Complexity: O(n + a * p) where n, a, p = lines, answers and parts
 * - Cyclomatic Complexity (CC): 4 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: from test/frontline-gaps.test.js; target >= 80%
 * - CRAP Score: 4.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function answered(text: string, seen: Seen, answers: Answers): string {
  return edited(text, openGaps(seen).filter((g) => g.key in answers).map((g) => editFor(text, seen.drawn, g, answers[g.key])));
}

/** The text with the edits made. A line that an edit leaves empty goes, and every line no edit names stays as it is. */
export function edited(text: string, edits: Edit[]): string {
  const lines = text.split("\n");
  // From the bottom up, so an edit does not move the lines still to come; a new line goes in before the one above it may leave.
  for (const e of [...edits].sort((a, b) => b.line - a.line || Number(!!a.change) - Number(!!b.change))) {
    const now = e.change?.(lines[e.line - 1]);
    if (now === undefined) lines.splice(e.line, 0, `    ${e.add}`);
    else if (now.trim()) lines[e.line - 1] = now;
    else lines.splice(e.line - 1, 1);
  }
  return lines.join("\n");
}

/** The answers with one set, or taken back when it is null or words with nothing in them. */
export function answerWith(answers: Answers, gap: Gap, answer: string | null): Answers {
  const { [gap.key]: _, ...rest } = answers;
  const blank = gap.rule !== "stale-front-fact" && !answer?.trim();
  return answer === null || blank ? rest : { ...rest, [gap.key]: answer };
}

/** The headline, the reason and the lead-in of the fix on a gap's sheet. */
export function wordsFor(gap: Gap): { title: string; why: string; how: string } {
  const n = gap.name;
  const words: Record<Rule, [string, string, string]> = {
    "unoffered-command": [`No screen offers ${n}`, `The ${gap.actor.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()} can do it in the model, and has no button for it anywhere.`, "One line puts it on a screen:"],
    "stale-front-fact": [`${n} is not in the model`, `${gap.element || "A command"} still has a message for it, and nobody will ever read those words.`, "The leftover goes:"],
    "list-without-empty": [`${n} is blank when it's empty`, "A list with no rows looks broken unless it says why.", "One line gives it words:"],
    "unshown-read-model": [`No screen shows ${n}`, "The model works it out, and nobody ever sees it.", "One line puts it on a screen:"],
    "unmessaged-refusal": [`${n} has no message`, "The model refuses, and nobody has written what the person reads.", "One message on the command:"],
  };
  const [title, why, how] = words[gap.rule];
  return { title, why, how };
}

/** The state of a part that shows what its gap was about. */
export function stateFor(gap: Gap, part: Part): string {
  if (gap.rule === "list-without-empty") return `empty:${gap.name}`;
  if (gap.rule === "unmessaged-refusal") return `reject:${gap.name}`;
  return gap.rule === "stale-front-fact" && part.kind === "command" && part.refusals.length ? `reject:${part.refusals[0].code}` : "normal";
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const inWords = (n: number) => WORDS[n] ?? String(n);
export const linesIn = (text: string) => text.trimEnd().split("\n").length;
export const leftWords = (left: number) => `${left} ${left === 1 ? "gap" : "gaps"} left`;
