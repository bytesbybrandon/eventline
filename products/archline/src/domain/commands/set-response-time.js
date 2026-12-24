// SetResponseTime: the response time of operations without one of their own.
import { ok, fail } from '../result.js';
import { RESPONSE_TIME_HINT, parseResponseTime } from '../load.js';

export const RESPONSE_TIME_SET = 'architecture-responsetime-set';

/**
 * Decides the default response time, refusing text that is not one and recording nothing when it is the same.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the written response time
 * - Cyclomatic Complexity (CC): 10 measured; target <= 8, over target
 * - Branch Coverage: 93.3% measured; target >= 90%
 * - CRAP Score: 10.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function decideSetResponseTime(state, command, meta) {
  const written = String(command.slo ?? '').trim();
  const slo = written ? parseResponseTime(written.startsWith('<') ? written : `<${written}`)?.text : null;
  if (slo === undefined) return fail('response-time-invalid', RESPONSE_TIME_HINT, { slo: command.slo });
  return ok(slo === (state.operations.fallback?.slo?.text ?? null) ? [] : [{ ...meta, name: RESPONSE_TIME_SET, slo }]);
}
