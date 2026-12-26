import { useCallback, useEffect, useRef, useState } from "react";
import { useKeptModel } from "@/hooks/use-kept-model";
import { runFrontline, type Shown } from "@/lib/frontline";
import { EXAMPLE_ANSWERS, answerWith, answered, openGaps, type Answers, type Gap } from "@/lib/frontline-gaps";
import toolLibrary from "@/examples/frontline/tool-library.dsl?raw";

function run(text: string): Shown {
  const r = runFrontline(text);
  if (!r.ok) throw new Error(`the landing page's model: ${r.message}`);
  return r;
}

function load() {
  const base = run(toolLibrary);
  return { text: toolLibrary, base, gaps: openGaps(base), done: run(answered(toolLibrary, base, EXAMPLE_ANSWERS)) };
}
/** The model as it ships, its gaps, and the engine's result with every example answer in it, which draws what is under each sheet. */
export type Model = ReturnType<typeof load>;
interface Now { answers: Answers; text: string; result: Shown }

/**
 * The visitor's answers, the model text they make, and the engine's latest result on it. Which gaps are open is the engine's word alone
 * (spec 076 FR-007): text that does not parse leaves the last result, and so the gap.
 * Marks pl:painted after each result is drawn, for the budget in e2e-frontline/landing.spec.ts.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key in the message box, on one model of about 100 lines)
 * - Complexity: O(n) per answer in the model's size, as frontline() is
 * - Cyclomatic Complexity (CC): 1 measured by ESLint's complexity rule, its callbacks 3; target <= 12
 * - Branch Coverage: e2e-frontline only; the decisions are in frontline-gaps.ts, under node --test; target >= 80%
 * - CRAP Score: 3.0 at full coverage; threshold <= 15
 * - Caching: the first two runs, for the page's life
 */
export function useAnswers() {
  const kept = useKeptModel();
  const [model] = useState(load);
  const [now, setNow] = useState<Now>({ answers: {}, text: model.text, result: model.base });
  const latest = useRef(now);
  useEffect(() => { kept.clear(); }, [kept]); // each visit starts from the model as it ships

  const settle = useCallback((changes: [Gap, string | null][]) => {
    const answers = changes.reduce((all, [gap, answer]) => answerWith(all, gap, answer), latest.current.answers);
    const text = answered(model.text, model.base, answers);
    const result = runFrontline(text);
    if (result.ok) kept.keep(text);
    latest.current = result.ok ? { answers, text, result } : { ...latest.current, answers };
    setNow(latest.current);
  }, [model, kept]);

  useEffect(() => {
    if (now.result === model.base) return;
    let timer = 0;
    const frame = requestAnimationFrame(() => { timer = window.setTimeout(() => performance.mark("pl:painted")); });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [now, model]);

  return { model, now, open: openGaps(now.result), settle };
}
