// The one adapter over frontline's engine (spec 075 FR-005): frontline() on eventline's parse and check, and the rows the CLI prints.
// Plain, type-strippable TypeScript with no @/ import, so node --test runs it as the page does (test/frontline.test.js).
import { frontline, countsOf, screenRows, findingRows } from "frontline-axi";
import type { Counts, CopyRow, CoverageItem, FindingRow, NoScreenRow, Result, Screen, ScreenRow } from "frontline-axi";
import eventline from "eventline-axi";

export { RULES } from "frontline-axi";
export type { CommandPart, Counts, CopyRow, CoverageItem, FindingRow, Input, NoScreenRow, Part, Refusal, Screen, Screen as EngineScreen, ScreenRow, ViewPart } from "frontline-axi";

export interface Shown {
  ok: true;
  counts: Counts;
  screens: ScreenRow[];
  copy: CopyRow[];
  noScreen: NoScreenRow[];
  findings: FindingRow[];
  html: string;
  drawn: Screen[];
  coverage: CoverageItem[];
  system: string | null;
  /** The parsed model, for the names the editor's completion offers. */
  model: unknown;
  /** The engine's own result, which the full design is drawn from; its screens are in the order of `drawn`. */
  result: Result;
}
export type Run = Shown | { ok: false; message: string; line?: number };

export const FILE = "model.dsl";
// Engine objects carry the parsed model's elements; the page keeps only the screen and part fields, as the CLI's JSON does.
const MODEL_KEYS = new Set(["command", "view", "element", "policy"]);
const plain = <T>(data: T): T => JSON.parse(JSON.stringify(data, (k, v) => (MODEL_KEYS.has(k) ? undefined : v)));

/**
 * Runs frontline on the text and returns what the page shows, or the error worded as frontline-axi words it.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every pause in typing)
 * - Complexity: O(n) in the model's size, as frontline() is
 * - Cyclomatic Complexity (CC): 9 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: 100% from test/frontline.test.js (a model, a parse error, a non-parse error); target >= 80%
 * - CRAP Score: 9.0; threshold <= 15
 * - Caching: none
 */
export function runFrontline(text: string, run = frontline): Run {
  try {
    const r = run(text, { parse: eventline.parse, check: eventline.check, file: FILE });
    const { screens, copy, noScreen } = screenRows(r);
    return { ok: true, counts: countsOf(r), screens, copy, noScreen, findings: findingRows(r), html: r.html, drawn: plain(r.screens), coverage: plain(r.coverage), system: r.model.system?.name ?? null, model: r.model, result: r };
  } catch (e) {
    const err = e as { line?: unknown; message?: string };
    if (typeof err?.line === "number") return { ok: false, message: `parse failed: ${FILE}:${err.line}: ${err.message}`, line: err.line };
    return { ok: false, message: `frontline hit an unexpected error: ${err?.message ?? e}` };
  }
}
