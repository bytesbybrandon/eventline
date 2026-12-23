// ChangePersistence: how services keep their data, as events or as state.
import { ok, fail } from '../result.js';
import { PERSISTENCES } from '../graph.js';

export const PERSISTENCE_CHANGED = 'architecture-persistence-changed';

export function decideChangePersistence(state, command, meta) {
  if (!PERSISTENCES.includes(command.persistence)) return fail('persistence-unknown', `unknown persistence: ${command.persistence}`, { persistence: command.persistence });
  return ok(state.persistence === command.persistence ? [] : [{ ...meta, name: PERSISTENCE_CHANGED, persistence: command.persistence }]);
}
