// SetZones: the number of zones the system runs in.
import { ok, fail } from '../result.js';
import { ZONES_HINT, isZones } from '../availability.js';

export const ZONES_SET = 'architecture-zones-set';

export function decideSetZones(state, command, meta) {
  const zones = command.zones ?? null;
  if (zones !== null && !isZones(zones)) return fail('zones-invalid', ZONES_HINT, { zones });
  return ok(zones === state.zones ? [] : [{ ...meta, name: ZONES_SET, zones }]);
}
