// Which services record each event and write which store in a split model (spec 002 N2 and N3, spec 009 B16, #280).
// graph.js draws the writes from it and the rules name the stores nothing writes from it, so the two cannot drift.
import { edgesOf } from './draft.js';

const CORE = 'b:svc-core';

/**
 * Whether a split model has a Core Service: without services, or for commands outside every service and calls to
 * commands no service declares (spec 002 Conventions, F7; splitServices in graph.js keeps it then).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(c + E) where c = commands, E = draft edges
 * - Cyclomatic Complexity (CC): 3 counted by hand, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage, over its lines); target >= 90%
 * - CRAP Score: 3.0 computed from those; threshold <= 10
 * - Caching: none
 */
const hasCore = (services, unbound, edges) => {
  const declared = new Set([...services.flatMap((s) => s.commands), ...unbound]);
  return !services.length || unbound.length > 0 || edges.some((e) => e.rel === 'call' && !declared.has(e.label));
};

/**
 * The services whose commands record an event, by key: each service its own, the Core Service those of the commands
 * outside every service, and every event of a model without services. coreRecords says whether the Core Service records any.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model): one pass over the services' events and one over the unbound commands' events
 * - Cyclomatic Complexity (CC): 6 counted by hand, its callbacks at most 3; target <= 8
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage, over its lines); target >= 90%
 * - CRAP Score: 6.0 computed from those; threshold <= 10
 * - Caching: none
 */
function commandRecorders(draft, services, unbound, core) {
  if (!services.length) return { commanded: () => core, coreRecords: true };
  const byEvent = new Map();
  for (const s of services) for (const ev of s.events) byEvent.set(ev, [...(byEvent.get(ev) || []), s.key]);
  const coreEvents = new Set(core.length ? unbound.flatMap((c) => draft.commandEvents?.[c] || []) : []);
  return { commanded: (ev) => byEvent.get(ev) ?? (coreEvents.has(ev) ? core : []), coreRecords: coreEvents.size > 0 };
}

/**
 * Who records the events no command records, and who owns each policy (N2): a policy's owners record the same events by
 * command, else record its trigger, through any chain of policies, else are the Core Service. An event no command records
 * is recorded by the owners of the last policy that records it, and a loop of policies that only trigger each other falls
 * back to the Core Service. Each policy's owners are worked out once, when first asked.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(p · v · r) where p = policies, v = events each, r = services recording each, the owners memoized
 * - Cyclomatic Complexity (CC): 4 counted by hand, recordedBy 3, policyOwners 6; target <= 8
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage, over its lines); target >= 90%
 * - CRAP Score: 4.0 computed from those; threshold <= 10
 * - Caching: the owners of each policy, for the life of the returned functions
 */
function policyRecorders(policies, commanded, core) {
  const byPolicy = new Map();
  for (const p of policies) for (const ev of p.events) if (!commanded(ev).length) byPolicy.set(ev, p);
  const owners = new Map();
  const recordedBy = (ev) => { const by = commanded(ev); return by.length || !byPolicy.has(ev) ? by : policyOwners(byPolicy.get(ev)); };
  const policyOwners = (p) => {
    if (owners.has(p)) return owners.get(p);
    owners.set(p, core); // what a loop back to this policy sees
    const by = [...new Set(p.events.flatMap(commanded))];
    const trigger = by.length || !p.trigger ? [] : recordedBy(p.trigger);
    owners.set(p, by.length ? by : trigger.length ? trigger : core);
    return owners.get(p);
  };
  return { recordedBy, policyOwners };
}

/**
 * Who records what and writes where in a split model, from the draft alone, so the rules can ask without a projection.
 * Events and policies are owned as policyRecorders says. The gateway's commands write every service's store, the Core
 * Service's only when it records events (N3), and only when some command records events.
 * Returns recordedBy(event) and policyOwners(policy edge) as service keys, the command writers and the written stores.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model): a pass over the draft edges and the policies' events; each policy's owners are found once
 * - Cyclomatic Complexity (CC): 6 counted by hand, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage, over its lines); target >= 90%
 * - CRAP Score: 6.0 computed from those; threshold <= 10
 * - Caching: edgesOf caches the draft's edges, and policyRecorders each policy's owners
 */
export function writeOwnership(draft) {
  const services = draft.services || [];
  const edges = edgesOf(draft);
  const unbound = draft.unboundCommands || [];
  const core = hasCore(services, unbound, edges) ? [CORE] : [];
  const { commanded, coreRecords } = commandRecorders(draft, services, unbound, core);
  const policies = edges.filter((e) => e.rel === 'append' && e.from !== '@api');
  const { recordedBy, policyOwners } = policyRecorders(policies, commanded, core);
  const writes = edges.some((e) => e.rel === 'append' && e.from === '@api');
  const commandWriters = new Set(writes ? [...(coreRecords ? core : []), ...services.map((s) => s.key)] : []);
  return { core: core.length > 0, recordedBy, policyOwners, commandWriters, written: new Set([...commandWriters, ...policies.flatMap(policyOwners)]) };
}
