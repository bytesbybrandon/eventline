// RemoveStore: a read model store goes away.
import { ok, fail } from '../result.js';

export const STORE_REMOVED = 'architecture-store-removed';

/**
 * Decides the removal of a read model store, refusing a store the document does not have.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(D) where D = read model stores in the document, a some over them
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideRemoveStore(state, command, meta) {
  if (!state.stores.some((s) => s.id === command.storeId)) return fail('store-unknown', `no store ${command.storeId}`, { storeId: command.storeId });
  return ok([{ ...meta, name: STORE_REMOVED, storeId: command.storeId }]);
}
