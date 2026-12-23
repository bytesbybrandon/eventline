// UpdateModel: a new version of the imported model swaps the draft, keeps requirements, positions and the .arch text.
import { ok, fail } from '../result.js';

export const MODEL_UPDATED = 'architecture-model-updated';

/**
 * Decides UpdateModel: one model-updated event, nothing for an identical model, or model-missing.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(T) where T = model text length, for comparing the two source texts
 * - Cyclomatic Complexity (CC): 8 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 8.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideUpdateModel(state, command, meta) {
  if (!state.draft) return fail('model-missing', 'there is no imported model to update; import one first');
  if (command.source?.name === state.draft.source?.name && command.source?.text === state.draft.source?.text) return ok([]);
  return ok([{ ...meta, name: MODEL_UPDATED, source: command.source, draft: command.draft }]);
}
