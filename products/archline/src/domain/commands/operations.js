// Operations by kind and their typed loads, shared by the SetOperation, SetFailure and SetDefaultLoad slices.
import { ok, fail } from '../result.js';
import { SCALE_HINT, commandsOf, parseScale } from '../load.js';
import { readModelsOf } from '../data.js';

/**
 * The names of the commands (kind C) or read models (kind Q) of the imported model.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model), a map over the draft's commands or read models
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const operationNames = (state, kind) => (kind === 'C' ? commandsOf(state.draft).map((c) => c.name) : kind === 'Q' ? readModelsOf(state.draft).map((r) => r.label) : []);

/**
 * A typed load: empty clears it. Messages per second are for streams, which only the text can describe.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the load text
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 87.5% measured; target >= 90%, below target
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function checkLoad(text) {
  const written = typeof text === 'string' ? text.trim() : '';
  if (!written) return ok(null);
  const scale = parseScale(written);
  return scale && !scale.messages ? ok(scale.text) : fail('load-invalid', SCALE_HINT, { scale: text });
}
