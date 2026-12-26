import { useEffect, useRef } from "react";
import type { Run } from "@/lib/frontline-lines";
import { hlLine } from "@/lib/model/highlight";

const top = (line: number) => `calc(var(--me-pad) + ${line - 1} * var(--me-line))`;

/**
 * The mock's line numbers and marks (spec 081 FR-018, FR-019), in a layer under spec 074's editor, whose files stay as they are.
 * Its lines do not wrap, so a line's place is its number times the line height. The lines the actions wrote are drawn again in bold.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key)
 * - Complexity: O(l) per render where l = lines, as one text node of numbers and one box for each run of marks
 * - Cyclomatic Complexity (CC): 2 measured by ESLint's complexity rule; target <= 12
 * - Branch Coverage: e2e-frontline only; not measured by node --test, which does not run the app's TSX; target >= 80%
 * - CRAP Score: 2.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function ModelLines({ text, count, runs, wrote }: { text: string; count: number; runs: Run[]; wrote: number[] }) {
  const layer = useRef<HTMLDivElement>(null);
  const down = useRef<HTMLDivElement>(null);
  const both = useRef<HTMLDivElement>(null);
  // The editor scrolls its own text box and says so to nobody, so this listens from outside (FR-023).
  useEffect(() => {
    const box = layer.current!.parentElement!.querySelector("textarea")!;
    const follow = () => {
      down.current!.style.transform = `translateY(${-box.scrollTop}px)`;
      both.current!.style.transform = `translate(${-box.scrollLeft}px, ${-box.scrollTop}px)`;
    };
    follow();
    box.addEventListener("scroll", follow);
    return () => box.removeEventListener("scroll", follow);
  }, []);
  const lines = wrote.length ? text.split("\n") : [];
  return (
    <div ref={layer} className="lines" aria-hidden="true">
      <div ref={down}>
        {runs.map((r) => <i key={r.from} className={`is-${r.mark}`} style={{ top: top(r.from), height: `calc(${r.to - r.from + 1} * var(--me-line))` }} />)}
      </div>
      <div ref={both}>
        <pre className="no">{Array.from({ length: count }, (_, i) => i + 1).join("\n")}</pre>
        {wrote.map((n) => <b key={n} style={{ top: top(n) }} dangerouslySetInnerHTML={{ __html: hlLine(lines[n - 1] ?? "") }} />)}
      </div>
    </div>
  );
}
