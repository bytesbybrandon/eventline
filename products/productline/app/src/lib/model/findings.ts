// What eventline's checks found, in the order and words of its playground (spec 078 User Story 7).
import { lineBefore, type Box } from "./board-lines.ts";

export type Severity = "error" | "warn" | "info";
/** What the page reads of a finding of the engine's `check`. */
export interface Finding {
  severity: Severity;
  rule: string;
  category: string;
  message: string;
  line?: number | null;
  endLine?: number | null;
  /** The statement it is about. */
  subject?: { line: number } | null;
  /** The reason the model gives with @accept. */
  accepted?: { reason: string };
}

/** The engine's profiles, with eventline's names and words for them. */
export type Profile = "core" | "workshop" | "eventmodeling" | "slicerm";
export const PROFILES: { id: Profile; name: string; about: string }[] = [
  { id: "core", name: "Language", about: "The language itself: what cannot mean what it says" },
  { id: "workshop", name: "Workshop", about: "The guidelines, every one as a hint: for exploring" },
  { id: "eventmodeling", name: "Event Modeling", about: "Event Modeling guidelines: information completeness, loops, slices" },
  { id: "slicerm", name: "Stricter", about: "Stricter: a slice is one unit of delivery" },
];

const RANK: Record<Severity, number> = { error: 0, warn: 1, info: 2 };
export const GLYPH: Record<Severity, string> = { error: "●", warn: "▲", info: "·" };
const WORD: Record<Severity, string> = { error: "error", warn: "warning", info: "hint" };
export const wordOf = (severity: Severity) => WORD[severity];

/** Worst first, then from the top of the text down; one without a line is last. */
export const inOrder = (findings: Finding[]) =>
  [...findings].sort((a, b) => RANK[a.severity] - RANK[b.severity] || (a.line || Infinity) - (b.line || Infinity) || 0);

/** How many of each severity, as "1 error, 2 warnings". */
export function countsIn(findings: Finding[]): string {
  const counts = (["error", "warn", "info"] as const).map((s) => [findings.filter((f) => f.severity === s).length, WORD[s]] as const);
  const some = counts.filter(([n]) => n).map(([n, word]) => `${n} ${word}${n === 1 ? "" : "s"}`);
  return some.length ? some.join(", ") : "No findings.";
}

/**
 * The worst severity on each line that has one, at the line's place in the text as it is now.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (every key)
 * - Complexity: O(F + T) where F, T = findings and text length
 * - Cyclomatic Complexity (CC): 6, and at most 4 in its loops, measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: every branch in test/findings.test.ts; target >= 80%
 * - CRAP Score: 6.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function marksOf(findings: Finding[], now: string, was: string): [line: number, severity: Severity][] {
  const worst = new Map<number, Severity>();
  for (const f of inOrder(findings)) if (f.line && !worst.has(f.line)) worst.set(f.line, f.severity);
  if (now === was || !worst.size) return [...worst];
  const rows = now.split("\n");
  const old = was.split("\n");
  const before = lineBefore(rows, old);
  // Of the lines that stand for one that had a mark, the unchanged one, else the first.
  const at = new Map<number, number>();
  rows.forEach((row, i) => {
    const n = before(i);
    if (worst.has(n) && (!at.has(n) || row === old[n - 1])) at.set(n, i + 1);
  });
  return [...at].map(([n, line]) => [line, worst.get(n)!]);
}

/** The messages of the errors and warnings on the lines of each box that has one. */
export function foundIn(boxes: Box[], findings: Finding[]): Map<string, string[]> {
  const serious = findings.filter((f) => f.severity !== "info" && f.line);
  const on = (b: Box) => serious.filter((f) => b.lines.some(([from, to]) => from <= f.line! && f.line! <= to)).map((f) => f.message);
  return new Map(boxes.map((b) => [b.id, on(b)] as const).filter(([, messages]) => messages.length));
}
