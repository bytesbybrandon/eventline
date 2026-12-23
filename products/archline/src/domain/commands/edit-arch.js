// EditArch: text typed by the user, refused while it has an error, so the document never holds text it can't read.
import { ok, fail } from '../result.js';
import { parseArch } from '../arch/index.js';
import { servicesOf } from './services.js';

export const ARCH_EDITED = 'architecture-text-edited';

/**
 * Decides EditArch: one text-edited event, nothing for the same text, or arch-invalid naming the first error's line.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(T) where T = text length, for one parse
 * - Cyclomatic Complexity (CC): 5 measured by `npm run measure`; target <= 8
 * - Branch Coverage: 87.5% measured by `npm run measure`; under the target of 90%: no text parseArch accepts gives an error without a line, so the plain-message branch is kept, unchanged, but never runs
 * - CRAP Score: 5.1 measured by `npm run measure`; threshold <= 10
 * - Caching: none
 */
export function decideEditArch(state, command, meta) {
  if (typeof command.text !== 'string') return fail('arch-invalid', 'the architecture text must be a string');
  if (command.text === state.arch) return ok([]);
  const parsed = parseArch(command.text, { services: servicesOf(state) });
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('arch-invalid', first.source.line ? `line ${first.source.line}: ${first.message}` : first.message, { diagnostics: parsed.diagnostics });
  return ok([{ ...meta, name: ARCH_EDITED, text: command.text }]);
}
