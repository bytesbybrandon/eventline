// The settings of a store, shared by the SetStore and SetPrimary slices.
import { ok, fail } from '../result.js';
import { STORE_KINDS, MAX_REPLICAS } from '../data.js';

export function checkSettings({ kind, shard, replicas }) {
  if (kind && !STORE_KINDS.includes(kind)) return fail('store-kind-unknown', `unknown store kind: ${kind}`, { kind });
  if (shard && !/^[A-Za-z_][\w-]*$/.test(shard)) return fail('shard-invalid', 'a shard key is the name of one field', { shard });
  if (!Number.isInteger(replicas) || replicas < 0 || replicas > MAX_REPLICAS) return fail('replicas-invalid', `replicas must be a whole number from 0 to ${MAX_REPLICAS}`, { replicas });
  return ok({ kind: kind || null, shard: shard || null, replicas });
}
