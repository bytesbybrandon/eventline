// ChangePersistence: how services keep their data, as events or as state.
import { ok, fail } from '../result.js';
import { PERSISTENCES } from '../graph.js';

export const PERSISTENCE_CHANGED = 'architecture-persistence-changed';

/**
 * Decides a change to how services keep their data, refusing an unknown persistence and recording nothing when it is the same.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideChangePersistence(state, command, meta) {
  if (!PERSISTENCES.includes(command.persistence)) return fail('persistence-unknown', `unknown persistence: ${command.persistence}`, { persistence: command.persistence });
  return ok(state.persistence === command.persistence ? [] : [{ ...meta, name: PERSISTENCE_CHANGED, persistence: command.persistence }]);
}
