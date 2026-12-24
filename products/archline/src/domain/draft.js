// The draft holds facts about the imported model (spec 002 T002, spec 009 T046a): its nodes, the commands each actor sends
// and the store writes, the events of each read model, the policies and the read models each command reads. The edges a
// projection lays out are derived here, in the order the translation used to draw them, once per draft.
const derived = new WeakMap();

/**
 * The draft's edges: reads, sends, each read model's projection and query, each policy's trigger, call and writes, and the
 * entry's write to the store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (inside every projection)
 * - Complexity: O(model) once per draft, then O(1) from the cache
 * - Cyclomatic Complexity (CC): measured by `npm run measure`; target <= 8
 * - Branch Coverage: measured by `npm run measure`; target >= 80%
 * - CRAP Score: measured by `npm run measure`; threshold <= 10
 * - Caching: a WeakMap by draft, which is never changed once made
 */
export function edgesOf(draft) {
  if (!draft) return [];
  if (!derived.has(draft)) derived.set(draft, derive(draft));
  return derived.get(draft);
}

const policyEdges = ({ runner, trigger, calls, emits }) => [
  { from: '@store', to: runner, rel: 'trigger', label: trigger ?? 'schedule', ...(calls.length ? { calls } : {}) },
  ...(calls.length ? [{ from: runner, to: '@api', rel: 'call', label: calls[0] }] : []),
  ...(emits.length ? [{ from: runner, to: '@store', rel: 'append', label: 'append', events: emits, ...(trigger ? { trigger } : {}) }] : []),
];

function derive(draft) {
  const facts = draft.edges || [];
  return [
    ...(draft.commandReads || []).flatMap(({ command, keys }) => keys.map((to) => ({ from: '@api', to, rel: 'read', label: 'read', command }))),
    ...facts.filter((e) => e.rel === 'command'),
    ...(draft.readModels || []).flatMap((r) => [
      { from: '@store', to: r.key, rel: 'project', label: 'project', events: r.events },
      { from: '@api', to: r.key, rel: 'query', label: 'query' },
    ]),
    ...(draft.policies || []).flatMap(policyEdges),
    ...facts.filter((e) => e.rel !== 'command'),
  ];
}
