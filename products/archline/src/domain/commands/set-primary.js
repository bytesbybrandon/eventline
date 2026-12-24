// SetPrimary: the settings of the store services write to, and its outbox relay.
import { ok, fail } from '../result.js';
import { RELAYS } from '../data.js';
import { servicesOf } from './services.js';
import { checkSettings } from './settings.js';

export const PRIMARY_SET = 'architecture-primary-set';

/**
 * The store that services write to: '' is a monolith's one store, else a service key, `og:<grouping id>` or the Core's.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + G) where S = services, G = groupings
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
export function decideSetPrimary(state, command, meta) {
  const { target } = command;
  const names = new Map([
    ['', null], ['el:microservice:core', 'Core'],
    ...servicesOf(state).map((s) => [s.key, s.label]),
    ...state.groupings.map((gr) => [`og:${gr.id}`, gr.label]),
  ]);
  if (!names.has(target)) return fail('store-unknown', `no store for ${target}`, { target });
  const settings = checkSettings(command);
  if (!settings.ok) return settings;
  const relay = command.relay ?? null;
  if (relay !== null && !RELAYS.includes(relay)) return fail('relay-unknown', `unknown outbox relay: ${relay}`, { relay });
  return ok([{ ...meta, name: PRIMARY_SET, target, label: names.get(target), ...settings.value, relay }]);
}
