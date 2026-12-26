import { useEffect, useState } from "react";
import type { DrawingEngine } from "@/lib/eventline-app";
import type { Drawable } from "@/lib/model/board-view";
import { inOrder, type Finding, type Profile } from "@/lib/model/findings";

const NONE: Finding[] = [];

/**
 * What the engine's checks find in the model, or null before they first ran, a frame after its drawing, so they never hold it up (spec 078 FR-050).
 * `findings` has none while the text does not parse.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(the engine's check) per model read or profile chosen
 * - Cyclomatic Complexity (CC): 3 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's hooks; e2e findings.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 3.0 at full coverage; threshold <= 25
 * - Caching: the last findings, until the next
 */
export function useFindings(engine: DrawingEngine | null, model: Drawable | null, profile: Profile, waits: boolean) {
  const [found, setFound] = useState<Finding[] | null>(null);
  useEffect(() => {
    if (!engine || !model) return setFound(null);
    let timer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setFound(inOrder(engine.check(model, { profile }))));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [engine, model, profile]);
  return { checked: found, findings: (!waits && found) || NONE };
}
