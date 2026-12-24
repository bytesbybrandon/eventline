// ChangeStyle: the communication mode, event-driven or request-response.
import { ok, fail } from '../result.js';
import { MODES } from '../graph.js';

export const STYLE_CHANGED = 'architecture-style-changed';

/**
 * Decides a change of communication mode, refusing an unknown mode and recording nothing when it is the same.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideChangeStyle(state, command, meta) {
  if (!MODES.includes(command.mode)) return fail('mode-unknown', `unknown mode: ${command.mode}`, { mode: command.mode });
  return ok(state.mode === command.mode ? [] : [{ ...meta, name: STYLE_CHANGED, mode: command.mode }]);
}
