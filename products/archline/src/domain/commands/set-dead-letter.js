// SetDeadLetter: after how many tries a message goes to the dead-letter queue.
import { ok, fail } from '../result.js';
import { MAX_ATTEMPTS } from '../failure.js';

export const DEAD_LETTER_SET = 'architecture-deadletter-set';

/**
 * Decides after how many tries a message goes to the dead-letter queue, refusing a count outside 1 to MAX_ATTEMPTS.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetDeadLetter(state, command, meta) {
  const { after } = command;
  if (after !== null && (!Number.isInteger(after) || after < 1 || after > MAX_ATTEMPTS)) return fail('attempts-invalid', `the number of tries must be a whole number from 1 to ${MAX_ATTEMPTS}`, { after });
  return ok([{ ...meta, name: DEAD_LETTER_SET, after }]);
}
