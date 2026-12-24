// SetStore: a store for read models, new or changed.
import { ok, fail } from '../result.js';
import { readModelsOf } from '../data.js';
import { GROUP_LABEL_MAX, slug } from '../arch/groupings.js';
import { checkSettings } from './settings.js';

export const STORE_SET = 'architecture-store-set';

/**
 * A store for read models. `storeId` names the one being changed; without it the store is new.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(Q + D + k · p) where Q = read models, D = stores, k = read models named, p = read models placed in stores
 * - Cyclomatic Complexity (CC): 15 measured, its callbacks at most 3; target <= 8, over target
 * - Branch Coverage: 91.3% measured; target >= 90%
 * - CRAP Score: 15.1 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function decideSetStore(state, command, meta) {
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  const id = slug(label);
  if (!id || label.length > GROUP_LABEL_MAX) return fail('store-label-invalid', `a store needs a name of 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`, { label: command.label });
  const current = state.stores.find((s) => s.id === command.storeId);
  if (command.storeId && !current) return fail('store-unknown', `no store ${command.storeId}`, { storeId: command.storeId });
  const others = state.stores.filter((s) => s !== current);
  if (others.some((s) => s.id === id)) return fail('store-label-taken', `a store named ${label} already exists`, { label });
  const readModels = Array.isArray(command.readModels) ? [...new Set(command.readModels)] : [];
  if (!readModels.length) return fail('store-empty', 'a store needs at least one read model');
  const labels = new Map(readModelsOf(state.draft).map((r) => [r.key, r.label]));
  // A store being changed may keep read models the model has lost.
  const unknown = readModels.find((k) => !labels.has(k) && !current?.readModels.includes(k));
  if (unknown) return fail('read-model-unknown', `the imported model has no read model ${unknown}`, { readModel: unknown });
  const taken = readModels.find((k) => others.some((s) => s.readModels.includes(k)));
  if (taken) return fail('read-model-placed', `${labels.get(taken) ?? taken} is already in another store`, { readModel: taken });
  const settings = checkSettings(command);
  if (!settings.ok) return settings;
  const names = readModels.map((k) => labels.get(k) ?? k.replace(/^el:read-model:/, ''));
  return ok([{ ...meta, name: STORE_SET, storeId: current?.id ?? id, label, names, ...settings.value }]);
}
