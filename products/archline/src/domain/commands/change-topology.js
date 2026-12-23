// ChangeTopology: monolith, microservices or serverless.
import { ok, fail } from '../result.js';
import { TOPOLOGIES } from '../graph.js';

export const TOPOLOGY_CHANGED = 'architecture-topology-changed';

export function decideChangeTopology(state, command, meta) {
  if (!TOPOLOGIES.includes(command.topology)) return fail('topology-unknown', `unknown topology: ${command.topology}`, { topology: command.topology });
  return ok(state.topology === command.topology ? [] : [{ ...meta, name: TOPOLOGY_CHANGED, topology: command.topology }]);
}
