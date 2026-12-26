import type { Suggestion } from "@/lib/eventline-app";

/**
 * The completion list (spec 074 FR-032 to FR-034): a listbox the editor owns, each option with its kind; a click
 * inserts the option and keeps focus in the editor. It stays in the page, hidden, while closed, so the editor's
 * `aria-controls` always names it.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (renders on every key while open)
 * - Complexity: O(S) per render where S = suggestions, at most complete.js's limit
 * - Cyclomatic Complexity (CC): 2 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: not measured by node --test; e2e editor.spec.ts reaches both; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function CompletionList({
  id,
  list,
  active,
  onPick,
  listRef,
}: {
  id: string;
  list: Suggestion | null;
  active: number;
  onPick: (i: number) => void;
  listRef: React.Ref<HTMLUListElement>;
}) {
  return (
    <ul
      id={id}
      ref={listRef}
      role="listbox"
      aria-label="Suggestions"
      className="me-list"
      hidden={!list}
      // A click on the list's scrollbar keeps focus in the editor.
      onMouseDown={(e) => e.preventDefault()}
    >
      {list?.items.map((it, i) => (
        <li
          key={`${it.kind}:${it.label}`}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === active}
          className={active < 0 && i === 0 ? "me-tab" : undefined}
          onMouseDown={(e) => {
            e.preventDefault();
            onPick(i);
          }}
        >
          {it.label}
          <span className="me-kind">{it.kind}</span>
        </li>
      ))}
    </ul>
  );
}
