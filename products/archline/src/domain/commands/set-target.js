// SetTarget: the availability target of the whole system.
import { ok, fail } from '../result.js';
import { TARGET_HINT, parseTarget } from '../availability.js';

export const TARGET_SET = 'architecture-target-set';

// The promises of the whole system. Each is empty or null for none.
export function decideSetTarget(state, command, meta) {
  const written = String(command.target ?? '').trim();
  const target = written ? parseTarget(written) : null;
  if (written && target === null) return fail('target-invalid', TARGET_HINT, { target: command.target });
  return ok(target === state.target ? [] : [{ ...meta, name: TARGET_SET, target }]);
}
