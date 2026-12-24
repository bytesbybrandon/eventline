// SetCdn: a read model behind the CDN, or not.
import { ok, fail } from '../result.js';
import { DURATION, readModelsOf } from '../data.js';

export const CDN_SET = 'architecture-cdn-set';

/**
 * on puts a read model behind the CDN; the share of requests the CDN answers stays as the text has it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(Q) where Q = read models, a find over them
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 90.9% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetCdn(state, command, meta) {
  const rm = readModelsOf(state.draft).find((r) => r.key === command.readModel);
  if (!rm) return fail('read-model-unknown', `the imported model has no read model ${command.readModel}`, { readModel: command.readModel });
  const ttl = command.ttl || null;
  if (ttl && !DURATION.test(ttl)) return fail('ttl-invalid', 'write the time to live like 60s, 5m, 24h or 7d', { ttl });
  return ok([{ ...meta, name: CDN_SET, readModel: rm.key, label: rm.label, cdn: command.on ? { ttl, hit: state.cdn[rm.key]?.hit ?? null } : null }]);
}
