// ChangeStyle: the communication mode axis of the style, written into the .arch text by evolve.
import { ok, fail } from '../result.js';
import { MODES } from '../style.js';

export const STYLE_CHANGED = 'architecture-style-changed';

/**
 * Decides ChangeStyle: one style-changed event, nothing for the current mode, or mode-unknown.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured by `npm run measure`; target <= 8
 * - Branch Coverage: 100% measured by `npm run measure`; target >= 90%
 * - CRAP Score: 3.0 measured by `npm run measure`; threshold <= 10
 * - Caching: none
 */
export function decideChangeStyle(state, command, meta) {
  if (!MODES.includes(command.mode)) return fail('mode-unknown', `unknown mode: ${command.mode}`, { mode: command.mode });
  return ok(state.mode === command.mode ? [] : [{ ...meta, name: STYLE_CHANGED, mode: command.mode }]);
}
