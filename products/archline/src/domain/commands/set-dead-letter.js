// SetDeadLetter: after how many tries a message goes to the dead-letter queue.
import { ok, fail } from '../result.js';
import { MAX_ATTEMPTS } from '../failure.js';

export const DEAD_LETTER_SET = 'architecture-dead-letter-set';

export function decideSetDeadLetter(state, command, meta) {
  const { after } = command;
  if (after !== null && (!Number.isInteger(after) || after < 1 || after > MAX_ATTEMPTS)) return fail('attempts-invalid', `the number of tries must be a whole number from 1 to ${MAX_ATTEMPTS}`, { after });
  return ok([{ ...meta, name: DEAD_LETTER_SET, after }]);
}
