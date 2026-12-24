// SetFailure: what an operation does when it fails.
import { ok, fail } from '../result.js';
import { TIMEOUT_HINT, LIMIT_HINT, parseTimeout, parseLimit } from '../load.js';
import { FALLBACKS } from '../failure.js';
import { operationNames } from './operations.js';

export const FAILURE_SET = 'architecture-failure-set';

/**
 * What an operation does when it fails. Null or empty leaves a part undecided.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model + t) where t = length of the option texts, operationNames and an includes over them
 * - Cyclomatic Complexity (CC): 15 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 15.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function decideSetFailure(state, command, meta) {
  const { kind, onFailure = null } = command;
  const names = operationNames(state, kind);
  if (!names.includes(command.operation)) return fail('operation-unknown', `the imported model has no operation ${command.operation}`, { operation: command.operation });
  if (onFailure !== null && !FALLBACKS.includes(onFailure)) return fail('fallback-unknown', `unknown way to fail: ${onFailure}`, { onFailure });
  const read = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const [timeout, limit, degradesTo] = [read(command.timeout), read(command.limit), read(command.degradesTo)];
  if (timeout && !parseTimeout(timeout)) return fail('timeout-invalid', TIMEOUT_HINT, { timeout });
  if (limit && !parseLimit(limit)) return fail('limit-invalid', LIMIT_HINT, { limit });
  if (onFailure === 'degrades' && !degradesTo) return fail('degrades-empty', 'say what users get instead, such as the last known list');
  const options = [
    ...(timeout ? [{ name: 'timeout', args: timeout }] : []),
    ...(onFailure ? [{ name: onFailure, args: onFailure === 'degrades' ? `"${degradesTo.replace(/["\\]/g, '\\$&')}"` : null }] : []),
    ...(limit ? [{ name: 'limit', args: limit }] : []),
  ];
  return ok([{ ...meta, name: FAILURE_SET, kind, operation: command.operation, options }]);
}
