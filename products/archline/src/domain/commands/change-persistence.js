// ChangePersistence: the persistence axis of the style, written into the .arch text by evolve.
import { ok, fail } from '../result.js';
import { PERSISTENCES } from '../style.js';

export const PERSISTENCE_CHANGED = 'architecture-persistence-changed';

/**
 * Decides ChangePersistence: one persistence-changed event, nothing for the current persistence, or persistence-unknown.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 3.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideChangePersistence(state, command, meta) {
  if (!PERSISTENCES.includes(command.persistence)) return fail('persistence-unknown', `unknown persistence: ${command.persistence}`, { persistence: command.persistence });
  return ok(state.persistence === command.persistence ? [] : [{ ...meta, name: PERSISTENCE_CHANGED, persistence: command.persistence }]);
}
