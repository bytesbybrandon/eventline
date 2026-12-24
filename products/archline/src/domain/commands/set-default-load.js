// SetDefaultLoad: the load of operations without one of their own.
import { ok } from '../result.js';
import { checkLoad } from './operations.js';

export const DEFAULT_LOAD_SET = 'architecture-default-load-set';

/**
 * Decides the default load of operations, refusing text that is not a load.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the load text
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetDefaultLoad(state, command, meta) {
  const scale = checkLoad(command.scale);
  return scale.ok ? ok([{ ...meta, name: DEFAULT_LOAD_SET, scale: scale.value }]) : scale;
}
