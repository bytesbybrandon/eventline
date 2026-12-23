// UngroupServices: a grouping is taken apart.
import { ok, fail } from '../result.js';

export const SERVICES_UNGROUPED = 'architecture-services-ungrouped';

export function decideUngroupServices(state, command, meta) {
  if (!state.groupings.some((gr) => gr.id === command.groupId)) return fail('grouping-unknown', `no grouping ${command.groupId}`, { groupId: command.groupId });
  return ok([{ ...meta, name: SERVICES_UNGROUPED, groupId: command.groupId }]);
}
