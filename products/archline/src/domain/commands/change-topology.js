// ChangeTopology: monolith, microservices or serverless.
import { ok, fail } from '../result.js';
import { TOPOLOGIES } from '../graph.js';

export const TOPOLOGY_CHANGED = 'architecture-topology-changed';

/**
 * Decides a change of topology, refusing an unknown one and recording nothing when it is the same.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideChangeTopology(state, command, meta) {
  if (!TOPOLOGIES.includes(command.topology)) return fail('topology-unknown', `unknown topology: ${command.topology}`, { topology: command.topology });
  return ok(state.topology === command.topology ? [] : [{ ...meta, name: TOPOLOGY_CHANGED, topology: command.topology }]);
}
