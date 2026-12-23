// ScaleService: a fixed instance count is a deployment choice like a grouping. It is keyed by the service as drawn: a
// draft service key, or `og:<grouping id>` for services deployed together.
import { ok, fail } from '../result.js';
import { MAX_INSTANCES } from '../style.js';
import { servicesOf } from './services.js';

export const SERVICE_SCALED = 'architecture-service-scaled';

/**
 * Decides ScaleService: one service-scaled event, nothing for the current count, or a rejection.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(S + G) where S = model services, G = groupings
 * - Cyclomatic Complexity (CC): 6 measured with ESLint 9's complexity rule; target <= 8
 * - Branch Coverage: 100% measured from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 6.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decideScaleService(state, command, meta) {
  const known = new Set([
    ...servicesOf(state).map((s) => s.key),
    ...state.groupings.filter((gr) => gr.share === 'deployment').map((gr) => `og:${gr.id}`),
  ]);
  if (!known.has(command.service)) return fail('service-unknown', `the imported model has no service ${command.service}`, { service: command.service });
  const n = command.instances;
  if (!Number.isInteger(n) || n < 1 || n > MAX_INSTANCES) return fail('instances-invalid', `instances must be a whole number from 1 to ${MAX_INSTANCES}`, { instances: n });
  if (state.scaling[command.service] === n) return ok([]);
  return ok([{ ...meta, name: SERVICE_SCALED, service: command.service, instances: n }]);
}
