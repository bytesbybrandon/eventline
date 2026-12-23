// ChangeTopology: the topology axis of the style, written into the .arch text by evolve.
import { ok, fail } from '../result.js';
import { TOPOLOGIES } from '../style.js';

export const TOPOLOGY_CHANGED = 'architecture-topology-changed';

/**
 * Decides ChangeTopology: one topology-changed event, nothing for the current topology, or topology-unknown.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 3.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideChangeTopology(state, command, meta) {
  if (!TOPOLOGIES.includes(command.topology)) return fail('topology-unknown', `unknown topology: ${command.topology}`, { topology: command.topology });
  return ok(state.topology === command.topology ? [] : [{ ...meta, name: TOPOLOGY_CHANGED, topology: command.topology }]);
}
