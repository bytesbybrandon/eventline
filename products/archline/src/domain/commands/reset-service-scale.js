// ResetServiceScale: a service goes back to following its load; nothing to do when it has no fixed count.
import { ok } from '../result.js';

export const SERVICE_SCALE_RESET = 'architecture-service-scale-reset';

/**
 * Decides a return to load-based scaling, recording nothing when the service has no fixed count.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const decideResetServiceScale = (state, command, meta) => ok(state.scaling[command.service] === undefined ? [] : [{ ...meta, name: SERVICE_SCALE_RESET, service: command.service }]);
