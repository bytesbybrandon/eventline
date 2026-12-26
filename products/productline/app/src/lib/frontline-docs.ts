// What frontline's docs page prints (spec 077): the engine's rule text and its results on the example model, and the page's own notes.
// Pure and type-strippable, so test/frontline-docs.test.js runs it in node on the real engine.
import { RULES, type Shown } from "./frontline.ts";
import { EXAMPLE_ANSWERS, answered, openGaps, type Rule } from "./frontline-gaps.ts";

/** The shell commands of the first section; the test runs each one. */
export const FIRST = ["npx -y frontline-axi model.dsl", "npx -y frontline-axi check model.dsl", "npx -y frontline-axi draw model.dsl -o screens.html"];

/** What the engine's own text leaves out about each check. Every claim has a case in test/frontline-docs.test.js. */
export const NOTES: Record<Rule, string> = {
  "unoffered-command": "A command needs no screen when it has another trigger, such as `type=endpoint`, `type=cli` or `type=agent`, when a policy runs it, or when its actor is a declared `service` or `worker`.",
  "unshown-read-model": "A read model with no trigger, `@query` or `@projection` is listed too, because frontline cannot tell who reads it.",
  "unmessaged-refusal": "Separate several codes with commas in one `@front.message(...)`. When no screen offers the command, frontline lists the command first, and its codes once it has a screen.",
  "list-without-empty": "This covers `@query(returns=list)` and `@query(returns=page)`, once a screen shows the read model.",
  "stale-front-fact": "You get this when you rename or remove a `reject` code and leave its message behind.",
};

interface Line { line: number; text: string }
export interface Check { id: Rule; title: string; why: string; fix: string; note: string; name: string; finding: string; gap: Line; verb: "Add" | "Change"; now: Line }

/**
 * The five checks, each with the gap the example model leaves: what the engine reports, the line it is about, and the line that clears it.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (runs once, when the docs page opens)
 * - Complexity: O(r * n) where r, n = rules and model lines
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its callbacks 2; target <= 12
 * - Branch Coverage: from test/frontline-docs.test.js; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function checksOf(text: string, base: Shown): Check[] {
  const was = text.split("\n");
  const gaps = openGaps(base);
  return RULES.map(([rule, title, why, fix]) => {
    const id = rule as Rule;
    const gap = gaps.find((g) => g.rule === id)!;
    const now = answered(text, base, { [gap.key]: EXAMPLE_ANSWERS[gap.key] }).split("\n");
    const at = now.findIndex((l, i) => l !== was[i]);
    return {
      id, title, why, fix, note: NOTES[id], name: gap.name,
      finding: base.coverage.find((c) => c.id === id)!.findings[0].message,
      gap: { line: gap.line, text: was[gap.line - 1].trim() },
      verb: now.length > was.length ? "Add" : "Change",
      now: { line: at + 1, text: now[at].trim() },
    };
  });
}
