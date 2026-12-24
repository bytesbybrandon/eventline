// SetCache: the cache in front of a read model.
import { ok, fail } from '../result.js';
import { CACHE_ENGINES, DURATION, readModelsOf } from '../data.js';

export const CACHE_SET = 'architecture-cache-set';

/**
 * engine null follows the model's annotation; 'none' turns the cache off.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(Q) where Q = read models, a find over them
 * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 12.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function decideSetCache(state, command, meta) {
  const rm = readModelsOf(state.draft).find((r) => r.key === command.readModel);
  if (!rm) return fail('read-model-unknown', `the imported model has no read model ${command.readModel}`, { readModel: command.readModel });
  const engine = command.engine ?? null;
  if (engine !== null && engine !== 'none' && !CACHE_ENGINES.includes(engine)) return fail('cache-unknown', `unknown cache: ${engine}`, { engine });
  const ttl = engine === null || engine === 'none' ? null : command.ttl || null;
  if (ttl && !DURATION.test(ttl)) return fail('ttl-invalid', 'write the time to live like 60s, 5m, 24h or 7d', { ttl });
  return ok([{ ...meta, name: CACHE_SET, readModel: rm.key, label: rm.label, cache: engine && { engine, ttl } }]);
}
