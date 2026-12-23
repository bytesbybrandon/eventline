// Operations by kind and their typed loads, shared by the SetOperation, SetFailure and SetDefaultLoad slices.
import { ok, fail } from '../result.js';
import { SCALE_HINT, commandsOf, parseScale } from '../load.js';
import { readModelsOf } from '../data.js';

// The names of the commands (kind C) or read models (kind Q) of the imported model.
export const operationNames = (state, kind) => (kind === 'C' ? commandsOf(state.draft).map((c) => c.name) : kind === 'Q' ? readModelsOf(state.draft).map((r) => r.label) : []);

// A typed load: empty clears it. Messages per second are for streams, which only the text can describe.
export function checkLoad(text) {
  const written = typeof text === 'string' ? text.trim() : '';
  if (!written) return ok(null);
  const scale = parseScale(written);
  return scale && !scale.messages ? ok(scale.text) : fail('load-invalid', SCALE_HINT, { scale: text });
}
