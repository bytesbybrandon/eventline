// GroupServices: a grouping is a deployment choice made in archline, not a fact of the eventline model: services (by
// draft service key) that share one store, or that are deployed together as one service. Its id comes from its name.
import { ok, fail } from '../result.js';
import { SHARES } from '../style.js';
import { GROUP_LABEL_MAX, slug } from '../arch/groupings.js';
import { servicesOf } from './services.js';

export const SERVICES_GROUPED = 'architecture-services-grouped';

/**
 * The name's refusal, if any: invalid, then taken; null when the name is free.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(G) where G = groupings
 * - Cyclomatic Complexity (CC): 5 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 5.0 measured from those two; threshold <= 10
 * - Caching: none
 */
function labelRefusal(state, command, label) {
  if (!label || label.length > GROUP_LABEL_MAX || !slug(label)) return fail('grouping-label-invalid', `a grouping needs a name of 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`, { label: command.label });
  if (state.groupings.some((gr) => gr.id === slug(label))) return fail('grouping-label-taken', `a grouping named ${label} already exists`, { label });
  return null;
}

/**
 * The services' refusal, if any: too few, then unknown, then already grouped; null when they can be grouped.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + k·M) where S = model services, k = services named, M = services already grouped
 * - Cyclomatic Complexity (CC): 4 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 4.0 measured from those two; threshold <= 10
 * - Caching: none
 */
function servicesRefusal(state, services) {
  if (services.length < 2) return fail('grouping-too-small', 'a grouping needs at least two services', { services });
  const known = new Set(servicesOf(state).map((s) => s.key));
  const unknown = services.find((k) => !known.has(k));
  if (unknown) return fail('service-unknown', `the imported model has no service ${unknown}`, { service: unknown });
  const taken = services.find((k) => state.groupings.some((gr) => gr.services.includes(k)));
  if (taken) return fail('service-already-grouped', `service ${taken} is already in a grouping; ungroup it first`, { service: taken });
  return null;
}

/**
 * Decides GroupServices: one services-grouped event, or the first rejection in the order share, name, services.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + G + k·M) where S = model services, G = groupings, k = services named, M = services already grouped
 * - Cyclomatic Complexity (CC): 6 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 6.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideGroupServices(state, command, meta) {
  const services = Array.isArray(command.services) ? [...new Set(command.services)] : [];
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  if (!SHARES.includes(command.share)) return fail('share-unknown', `unknown share: ${command.share}`, { share: command.share });
  return labelRefusal(state, command, label) ?? servicesRefusal(state, services) ?? ok([{ ...meta, name: SERVICES_GROUPED, groupId: slug(label), label, services, share: command.share }]);
}
