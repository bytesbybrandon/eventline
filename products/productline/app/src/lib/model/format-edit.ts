interface Edit {
  from: number;
  to: number;
  insert: string;
  selStart: number;
  selEnd: number;
}
interface Deps {
  format: (text: string) => { text: string; error: Error | null };
  replaceAll: (text: string, next: string, caret: number) => Edit;
}

/**
 * Format (spec 074 FR-050): the edit that lays the text out, the formatter's refusal, or nothing to do, which is also
 * the answer for text that does not parse, since the status line already says why.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one click)
 * - Complexity: O(n + k log k), eventline's format with its two parses
 * - Cyclomatic Complexity (CC): 5 measured with ESLint's complexity rule; target <= 10
 * - Branch Coverage: every branch in test/format-edit.test.ts; target >= 80%
 * - CRAP Score: 5.0 at full coverage; threshold <= 15
 * - Caching: none
 */
export function planFormat(text: string, [start, end]: [number, number], d: Deps): { edit: Edit } | { refused: string } | null {
  const r = d.format(text);
  if (r.error?.name === "FormatError") return { refused: r.error.message };
  if (r.error || r.text === text) return null;
  // Both ends of the selection keep their line and column, as replaceAll keeps the caret's.
  return { edit: { ...d.replaceAll(text, r.text, start), selEnd: d.replaceAll(text, r.text, end).selStart } };
}
