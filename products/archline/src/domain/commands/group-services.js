// GroupServices: services that share one store, or are deployed together as one unit.
import { ok, fail } from '../result.js';
import { SHARES } from '../graph.js';
import { GROUP_LABEL_MAX, slug } from '../arch/groupings.js';
import { servicesOf } from './services.js';

export const SERVICES_GROUPED = 'architecture-services-grouped';

// A grouping is a deployment choice made in archline, not a fact of the eventline model: services (by draft service
// key) that share one store, or that are deployed together as one service. Its id comes from its name.
export function decideGroupServices(state, command, meta) {
  const known = new Set(servicesOf(state).map((s) => s.key));
  const services = Array.isArray(command.services) ? [...new Set(command.services)] : [];
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  if (!SHARES.includes(command.share)) return fail('share-unknown', `unknown share: ${command.share}`, { share: command.share });
  if (!label || label.length > GROUP_LABEL_MAX || !slug(label)) return fail('grouping-label-invalid', `a grouping needs a name of 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`, { label: command.label });
  if (state.groupings.some((gr) => gr.id === slug(label))) return fail('grouping-label-taken', `a grouping named ${label} already exists`, { label });
  if (services.length < 2) return fail('grouping-too-small', 'a grouping needs at least two services', { services });
  const unknown = services.find((k) => !known.has(k));
  if (unknown) return fail('service-unknown', `the imported model has no service ${unknown}`, { service: unknown });
  const taken = services.find((k) => state.groupings.some((gr) => gr.services.includes(k)));
  if (taken) return fail('service-already-grouped', `service ${taken} is already in a grouping; ungroup it first`, { service: taken });
  return ok([{ ...meta, name: SERVICES_GROUPED, groupId: slug(label), label, services, share: command.share }]);
}
