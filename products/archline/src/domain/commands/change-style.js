// ChangeStyle: the communication mode, event-driven or request-response.
import { ok, fail } from '../result.js';
import { MODES } from '../graph.js';

export const STYLE_CHANGED = 'architecture-style-changed';

export function decideChangeStyle(state, command, meta) {
  if (!MODES.includes(command.mode)) return fail('mode-unknown', `unknown mode: ${command.mode}`, { mode: command.mode });
  return ok(state.mode === command.mode ? [] : [{ ...meta, name: STYLE_CHANGED, mode: command.mode }]);
}
