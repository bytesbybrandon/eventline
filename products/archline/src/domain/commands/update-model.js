// UpdateModel: a new version of the imported model swaps the draft and keeps positions and the .arch text.
import { ok, fail } from '../result.js';

export const MODEL_UPDATED = 'architecture-model-updated';

export function decideUpdateModel(state, command, meta) {
  if (!state.draft) return fail('model-missing', 'there is no imported model to update; import one first');
  return ok([{ ...meta, name: MODEL_UPDATED, source: command.source, draft: command.draft }]);
}
