// ResetServiceScale: back to following traffic; nothing to do when the service has no fixed count.
import { ok } from '../result.js';

export const SERVICE_SCALE_RESET = 'architecture-service-scale-reset';

/**
 * Decides ResetServiceScale: one service-scale-reset event, or nothing when the service has no fixed count.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideResetServiceScale(state, command, meta) {
  return ok(state.scaling[command.service] === undefined ? [] : [{ ...meta, name: SERVICE_SCALE_RESET, service: command.service }]);
}
