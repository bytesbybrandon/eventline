// RecordRequirement: a non-functional requirement is recorded as the event named for it.
import { ok, fail } from '../result.js';
import { REQUIREMENTS } from '../requirements.js';

/**
 * Decides RecordRequirement: one event named for the requirement, with its params normalized, or a rejection.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) for the lookup, an own key of REQUIREMENTS, plus the requirement's param check
 * - Cyclomatic Complexity (CC): 4 measured by `npm run measure`; target <= 8
 * - Branch Coverage: 100% measured by `npm run measure`; target >= 90%
 * - CRAP Score: 4.0 measured by `npm run measure`; threshold <= 10
 * - Caching: none
 */
export function decideRecordRequirement(state, command, meta) {
  if (!Object.hasOwn(REQUIREMENTS, command.name)) return fail('requirement-unknown', `unknown requirement event: ${command.name}`, { name: command.name });
  const params = REQUIREMENTS[command.name].params(command.params || {});
  return params.ok ? ok([{ ...meta, name: command.name, params: params.value }]) : params;
}
