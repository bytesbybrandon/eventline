// The settings of a store, shared by the SetStore and SetPrimary slices.
import { ok, fail } from '../result.js';
import { STORE_KINDS, MAX_REPLICAS } from '../data.js';

/**
 * Checks a store's kind, shard key and replicas, giving them with empty ones as null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = length of the shard key
 * - Cyclomatic Complexity (CC): 10 measured; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 10.0 measured; threshold <= 10
 * - Caching: none
 */
export function checkSettings({ kind, shard, replicas }) {
  if (kind && !STORE_KINDS.includes(kind)) return fail('store-kind-unknown', `unknown store kind: ${kind}`, { kind });
  if (shard && !/^[A-Za-z_][\w-]*$/.test(shard)) return fail('shard-invalid', 'a shard key is the name of one field', { shard });
  if (!Number.isInteger(replicas) || replicas < 0 || replicas > MAX_REPLICAS) return fail('replicas-invalid', `replicas must be a whole number from 0 to ${MAX_REPLICAS}`, { replicas });
  return ok({ kind: kind || null, shard: shard || null, replicas });
}
