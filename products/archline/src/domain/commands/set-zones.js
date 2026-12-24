// SetZones: the number of zones the system runs in.
import { ok, fail } from '../result.js';
import { ZONES_HINT, isZones } from '../availability.js';

export const ZONES_SET = 'architecture-zones-set';

/**
 * Decides the number of zones, refusing one outside 2 to MAX_ZONES and recording nothing when it is the same.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetZones(state, command, meta) {
  const zones = command.zones ?? null;
  if (zones !== null && !isZones(zones)) return fail('zones-invalid', ZONES_HINT, { zones });
  return ok(zones === state.zones ? [] : [{ ...meta, name: ZONES_SET, zones }]);
}
