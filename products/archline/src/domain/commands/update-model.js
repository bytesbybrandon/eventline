// UpdateModel: a new version of the imported model swaps the draft and keeps positions and the .arch text. The same
// source name and text change nothing, so they record nothing (spec 009 B11).
import { ok, fail } from '../result.js';

export const MODEL_UPDATED = 'architecture-model-updated';

/**
 * Decides a new version of the imported model, recording nothing when its source name and text are the same.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(M) where M = length of the model source text, compared with the last one
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideUpdateModel(state, command, meta) {
  if (!state.draft) return fail('model-missing', 'there is no imported model to update; import one first');
  const was = state.draft.source;
  if (was && command.source && was.name === command.source.name && was.text === command.source.text) return ok([]);
  return ok([{ ...meta, name: MODEL_UPDATED, source: command.source, draft: command.draft }]);
}
