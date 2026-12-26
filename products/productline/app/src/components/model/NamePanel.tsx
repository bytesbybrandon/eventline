import { useId } from "react";
import { ChevronDown } from "lucide-react";
import type { Box } from "@/lib/model/board-lines";
import type { Drawable } from "@/lib/model/board-view";
import { factsOf } from "@/lib/model/name-facts";

interface Props {
  model: Drawable | null;
  box?: Box;
  /** The first of its lines. */
  line?: number;
  open: boolean;
  onFold: (open: boolean) => void;
}

/**
 * What the model says about the selected name, under the drawing; folded, only the heading is left (spec 078 FR-044).
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view)
 * - Complexity: O(S) per selection while open, where S = statements
 * - Cyclomatic Complexity (CC): 10 measured with ESLint's complexity rule; target <= 15
 * - Branch Coverage: not measured by node --test, which does not run the app's TSX; e2e contexts.spec.ts reaches each branch; target >= 70%
 * - CRAP Score: 10.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function NamePanel({ model, box, line, open, onFold }: Props) {
  const id = useId();
  const name = box?.label.replace(/\(.*/, "");
  // Of two contexts with one name the engine writes Context.name.
  const facts = open && model && name ? factsOf(model, name.split(".").pop()!, line) : [];
  return (
    <section className="mb-about text-xs" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>
        <button type="button" className="mb-fold" aria-expanded={open} aria-controls={id} onClick={() => onFold(!open)}>
          <ChevronDown aria-hidden="true" className="h-4 w-4" />
          {name ? `What the model says about ${name}` : "What the model says about a name"}
        </button>
      </h2>
      <div id={id} className="mb-facts" hidden={!open} data-testid="facts">
        {!name && <p>Press a box or find a name.</p>}
        {name && (
          <p>
            {line && `Line ${line}. `}
            {facts.map(([words, names]) => (
              <span key={words}>
                {words}
                {names.map((n, i) => (
                  <span key={n}>
                    {i ? ", " : " "}
                    <code>{n}</code>
                  </span>
                ))}
                {". "}
              </span>
            ))}
            {!facts.length && "The model says nothing more about it."}
          </p>
        )}
      </div>
    </section>
  );
}
