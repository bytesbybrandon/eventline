// UngroupServices: a grouping is taken apart.
import { ok, fail } from '../result.js';

export const SERVICES_UNGROUPED = 'architecture-services-ungrouped';

/**
 * Decides taking a grouping apart, refusing a grouping the document does not have.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(G) where G = groupings, a some over them
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideUngroupServices(state, command, meta) {
  if (!state.groupings.some((gr) => gr.id === command.groupId)) return fail('grouping-unknown', `no grouping ${command.groupId}`, { groupId: command.groupId });
  return ok([{ ...meta, name: SERVICES_UNGROUPED, groupId: command.groupId }]);
}
