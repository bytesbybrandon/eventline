// RemoveStore: a read model store goes away.
import { ok, fail } from '../result.js';

export const STORE_REMOVED = 'architecture-store-removed';

export function decideRemoveStore(state, command, meta) {
  if (!state.stores.some((s) => s.id === command.storeId)) return fail('store-unknown', `no store ${command.storeId}`, { storeId: command.storeId });
  return ok([{ ...meta, name: STORE_REMOVED, storeId: command.storeId }]);
}
