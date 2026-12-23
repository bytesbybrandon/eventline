// UpdateModel: a new version of the imported model swaps the draft and keeps positions and the .arch text. The same
// source name and text change nothing, so they record nothing (spec 009 B11).
import { ok, fail } from '../result.js';

export const MODEL_UPDATED = 'architecture-model-updated';

export function decideUpdateModel(state, command, meta) {
  if (!state.draft) return fail('model-missing', 'there is no imported model to update; import one first');
  const was = state.draft.source;
  if (was && command.source && was.name === command.source.name && was.text === command.source.text) return ok([]);
  return ok([{ ...meta, name: MODEL_UPDATED, source: command.source, draft: command.draft }]);
}
