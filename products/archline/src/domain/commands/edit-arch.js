// EditArch: text typed by the user, refused while it has an error, so the document never holds text it cannot read.
import { ok, fail } from '../result.js';
import { parseArch, archReferences } from '../arch/index.js';

export const ARCH_EDITED = 'architecture-text-edited';

/**
 * Text typed by the user: refused while it has an error, so the document never holds text it can't read.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L + model): one parse of the new text, with archReferences read from the draft once
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 87.5% measured; target >= 90%, below target
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideEditArch(state, command, meta) {
  if (typeof command.text !== 'string') return fail('arch-invalid', 'the architecture text must be a string');
  if (command.text === state.arch) return ok([]);
  const parsed = parseArch(command.text, archReferences(state.draft));
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('arch-invalid', first.source.line ? `line ${first.source.line}: ${first.message}` : first.message, { diagnostics: parsed.diagnostics });
  return ok([{ ...meta, name: ARCH_EDITED, text: command.text }]);
}
