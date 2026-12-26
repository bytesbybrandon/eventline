import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GLYPH, type Severity } from "@/lib/model/findings";

/**
 * The worst finding on each line that has one, in the margin of the editor beside it (spec 078 FR-052).
 * They are drawn into the editor's own layer of marks, which follows its scroll, so the editor that frontline shares stays as it is.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(M) per render where M = marks
 * - Cyclomatic Complexity (CC): 2 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e findings.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function FindingMarks({ found }: { found: [line: number, severity: Severity][] }) {
  const here = useRef<HTMLSpanElement>(null);
  const [layer, setLayer] = useState<Element | null>(null);
  useLayoutEffect(() => setLayer(here.current!.parentElement!.querySelector(".me-marks > div")), []);
  return (
    <>
      <span ref={here} hidden />
      {layer &&
        createPortal(
          found.map(([n, severity]) => (
            <span key={n} className="me-found" data-testid="finding-mark" data-line={n} data-severity={severity} style={{ top: `calc(var(--me-pad) + ${n - 1} * var(--me-line))` }}>
              {GLYPH[severity]}
            </span>
          )),
          layer,
        )}
    </>
  );
}
