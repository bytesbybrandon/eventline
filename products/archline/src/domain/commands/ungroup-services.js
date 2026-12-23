// UngroupServices: a grouping is removed and its services are drawn on their own again.
import { ok, fail } from '../result.js';

export const SERVICES_UNGROUPED = 'architecture-services-ungrouped';

/**
 * Decides UngroupServices: one services-ungrouped event, or grouping-unknown.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(G) where G = groupings
 * - Cyclomatic Complexity (CC): 2 measured by `npm run measure`; target <= 8
 * - Branch Coverage: 100% measured by `npm run measure`; target >= 90%
 * - CRAP Score: 2.0 measured by `npm run measure`; threshold <= 10
 * - Caching: none
 */
export function decideUngroupServices(state, command, meta) {
  if (!state.groupings.some((gr) => gr.id === command.groupId)) return fail('grouping-unknown', `no grouping ${command.groupId}`, { groupId: command.groupId });
  return ok([{ ...meta, name: SERVICES_UNGROUPED, groupId: command.groupId }]);
}
