// arch.deploy: services shipped as one unit, fixed instance counts, what runs each piece (containers or functions), and
// the availability target and zones of the whole system. Reads style's groups so names stay unique.
import { MAX_INSTANCES } from '../../graph.js';
import { TARGET_HINT, ZONES_HINT, isZones, minimumFor, parseTarget } from '../../availability.js';
import { RUNTIMES, MAX_CONCURRENCY, defaultRuntime, computeKey } from '../../compute.js';
import { namedKey } from '../../keys.js';
import { isName } from '../lexer.js';
import { parseGrouping, groupingConflicts, unknownServices, toGrouping, serviceKey, knownServices, servicesHint } from '../groupings.js';

/**
 * The unit with this name, ignoring case, or undefined.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(U) where U = units
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const unitNamed = (units, name) => units.find((u) => u.label.toLowerCase() === String(name).toLowerCase());

/**
 * The units by lowercased name, the first of a repeated name winning, as unitNamed would.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(U) where U = units
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 2 of 2 branches); target >= 90%
 * - CRAP Score: 3.0 from these; threshold <= 10
 * - Caching: none
 */
const unitIndex = (units) => {
  const m = new Map();
  for (const u of units) if (!m.has(u.label.toLowerCase())) m.set(u.label.toLowerCase(), u);
  return m;
};

/**
 * What a scale line sizes: a unit (by its name) before a service, keyed by its @id when the draft's ids give one. A caller
 * with many lines passes a unitIndex built once.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) with an index, O(U + i) without, U = units, i = ids
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 3 of 3 branches); target >= 90%
 * - CRAP Score: 3.0 from these; threshold <= 10
 * - Caching: none
 */
export const targetKey = (units, name, ids, index = unitIndex(units)) => {
  const unit = index.get(String(name).toLowerCase());
  return unit ? `og:${unit.id}` : serviceKey(name, ids);
};

/**
 * What a run line is about: a unit before a service, a worker, or the reserved names API and Core, as computeKey names
 * the node: #id for a service or worker the draft's ids give one (spec 011 D7). A caller with many lines passes a
 * unitIndex built once.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) with an index, O(U + i) without, U = units, i = ids
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 8
 * - Branch Coverage: 100% measured (lcov, 3 of 3 branches); target >= 90%
 * - CRAP Score: 3.0 from these; threshold <= 10
 * - Caching: none
 */
export const runKey = (units, name, ids, index = unitIndex(units)) => {
  const unit = index.get(String(name).toLowerCase());
  return unit ? `og:${unit.id}` : computeKey(namedKey('worker', ['service', 'worker'], name, ids));
};

/**
 * Each later item whose key was already used, reported against the first.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(n · k) where n = items in the list, k = the cost of keyOf
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const repeated = (list, keyOf, message) => {
  const seen = new Map();
  return list.flatMap((x) => {
    const prev = seen.get(keyOf(x));
    if (!prev) { seen.set(keyOf(x), x); return []; }
    return [{ at: x, message: message(x, prev) }];
  });
};

/**
 * The run line of a service, unit or worker: its own, else that of the unit it is deployed in (spec 009 B3).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(g + Q · U) where g = services across units, Q = run lines, U = units, a runKey per run line
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const runFor = (units, runs, name) => {
  const unit = units.find((u) => u.services.some((s) => s.toLowerCase() === String(name).toLowerCase()));
  return runs.find((r) => runKey(units, r.target) === runKey(units, name)) ?? (unit && runs.find((r) => runKey(units, r.target) === `og:${unit.id}`));
};

/**
 * Whether a service, unit or worker runs on functions, by its run line or the topology's default.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(g + Q · U) where g = services across units, Q = run lines, U = units
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
const onFunctions = (own, required, name) => (runFor(own.units, own.runs, name)?.on ?? defaultRuntime(required.style.style?.topology)) === 'functions';

export default {
  name: 'deploy',
  requires: ['style'],
  /**
   * The empty state of the deploy module.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(1)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  init: () => ({ units: [], scales: [], runs: [], target: null, zones: null }),
  statements: {
    /**
     * Reads a unit line: services shipped as one deployable.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(k + s) where k = keys in the block, s = services listed
     * - Cyclomatic Complexity (CC): 1 measured; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
    unit: (st, ctx) => parseGrouping(st, ctx, 'deployment', ctx.own.units),
    /**
     * Reads the target line: the availability target of the whole system.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(1)
     * - Cyclomatic Complexity (CC): 5 measured; target <= 8
     * - Branch Coverage: 25% measured; target >= 90%, below target
     * - CRAP Score: 15.5 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    target(st, ctx) {
      const prev = ctx.own.target;
      if (prev) return ctx.fail(`target is already set on line ${prev.line}`);
      const percent = st.args.length === 1 && !st.block ? parseTarget(st.args[0].v) : null;
      if (percent === null) return ctx.fail(TARGET_HINT);
      ctx.own.target = { percent, line: st.line, endLine: st.endLine };
    },
    /**
     * Reads the zones line: how many zones the system runs in.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(1)
     * - Cyclomatic Complexity (CC): 6 measured; target <= 8
     * - Branch Coverage: 25% measured; target >= 90%, below target
     * - CRAP Score: 21.2 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    zones(st, ctx) {
      const prev = ctx.own.zones;
      if (prev) return ctx.fail(`zones is already set on line ${prev.line}`);
      const count = st.args.length === 1 && !st.block && /^\d+$/.test(st.args[0].v) ? Number(st.args[0].v) : NaN;
      if (!isZones(count)) return ctx.fail(ZONES_HINT);
      ctx.own.zones = { count, line: st.line, endLine: st.endLine };
    },
    /**
     * Reads a scale line: a fixed instance count for a service or unit.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(1)
     * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over target
     * - Branch Coverage: 83.3% measured; target >= 90%, below target
     * - CRAP Score: 12.7 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    scale(st, ctx) {
      const [target, how, count, ...rest] = st.args;
      if (!isName(target) || how?.t !== 'word') return ctx.fail('scale needs a service or unit and a count, such as scale TweetFeed fixed 3');
      if (how.v !== 'fixed') return ctx.fail(`"${how.v}" scaling isn't available yet; write scale ${target.v} fixed <count>`);
      const n = count?.t === 'word' && /^\d+$/.test(count.v) ? Number(count.v) : NaN;
      if (rest.length || !Number.isInteger(n) || n < 1 || n > MAX_INSTANCES) return ctx.fail(`scale ${target.v} fixed takes a whole number from 1 to ${MAX_INSTANCES}`);
      ctx.own.scales.push({ target: target.v, instances: n, line: st.line, endLine: st.endLine });
    },
    /**
     * Reads a run line: whether a service, unit or worker runs on containers or functions.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(k) where k = keys in the block
     * - Cyclomatic Complexity (CC): 19 measured; target <= 8, over target
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 19.0 measured; threshold <= 10, over threshold
     * - Caching: none
     */
    run(st, ctx) {
      const [target, on, runtime, ...rest] = st.args;
      if (!isName(target) || on?.v !== 'on' || !RUNTIMES.includes(runtime?.v) || rest.length) return ctx.fail('run needs a service, unit or worker and what it runs on, such as run TweetFeed on containers or run notification-worker on functions { max: 100 }');
      const other = [...(st.block?.keys() ?? [])].find((k) => k !== 'max');
      if (other) return ctx.fail(`run takes max only; "${other}" is not a key`);
      const max = st.block?.get('max');
      if (max && runtime.v !== 'functions') return ctx.fail('max limits functions; containers take scale <service> fixed <count>');
      if (max && (max.length !== 1 || !/^\d+$/.test(max[0]) || Number(max[0]) < 1 || Number(max[0]) > MAX_CONCURRENCY)) return ctx.fail(`max takes a whole number from 1 to ${MAX_CONCURRENCY}`);
      ctx.own.runs.push({ target: target.v, on: runtime.v, max: max ? Number(max[0]) : null, line: st.line, endLine: st.endLine });
    },
  },
  checks: [
    /**
     * Conflicts between two groups are style's to report.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(G log G + m) where G = groups and units, m = their members
     * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
    ({ own, required }) => groupingConflicts([...required.style.groups, ...own.units])
      .filter((c) => c.at.share === 'deployment' || c.other.share === 'deployment'),
    /**
     * A second scale or run line for one target.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(s + r + U) where s, r = scale and run lines, U = units, indexed once
     * - Cyclomatic Complexity (CC): 1 counted by hand, its callbacks at most 1; target <= 8
     * - Branch Coverage: 100% measured (lcov, 4 of 4 branches, callbacks included); target >= 90%
     * - CRAP Score: 1.0 from these; threshold <= 10
     * - Caching: none
     */
    ({ own }) => {
      const index = unitIndex(own.units);
      return [
        ...repeated(own.scales, (s) => targetKey(own.units, s.target, null, index), (s, prev) => `${s.target} is already scaled on line ${prev.line}`),
        ...repeated(own.runs, (r) => runKey(own.units, r.target, null, index), (r, prev) => `${r.target} already has a run line on line ${prev.line}`),
      ];
    },
  ],
  rules: [
    {
      id: 'scale-ignored',
      /**
       * Reports scale lines for code on functions, which scale on their own.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(F · (g + Q · U)) where F = scale lines, g = services across units, Q = run lines, U = units
       * - Cyclomatic Complexity (CC): 1 measured; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required }) => own.scales
        .filter((s) => onFunctions(own, required, s.target))
        .map((s) => ({ at: s, message: `${s.target} runs on functions, which scale on their own, so this count isn't used` })),
    },
    {
      id: 'scale-below-target',
      /**
       * Reports fixed counts below what the availability target or zones need, in a split design.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(S + F · (g + Q · U)) where S = services, F = scale lines, g = unit services, Q = run lines, U = units
       * - Cyclomatic Complexity (CC): 13 measured, its callbacks at most 4; target <= 8, over target
       * - Branch Coverage: 94.1% measured; target >= 90%
       * - CRAP Score: 13.0 measured; threshold <= 10, over threshold
       * - Caching: none
       */
      check: ({ own, required, services }) => {
        // A monolith has no fixed counts, and a count for something the model lacks isn't used.
        if (!services || (required.style.style?.topology ?? 'monolith') === 'monolith') return [];
        const known = knownServices(services);
        const need = minimumFor(own.target?.percent ?? null, own.zones?.count ?? null);
        const perZone = need.zones > 1 && need.instances === need.zones;
        const reason = own.zones && perZone ? `zones ${own.zones.count}` : `target ${own.target?.percent}%`;
        return own.scales
          .filter((s) => s.instances < need.instances && !onFunctions(own, required, s.target) && (unitNamed(own.units, s.target) || known.has(s.target.toLowerCase())))
          .map((s) => ({ at: s, message: `${s.target} is fixed at ${s.instances}, but ${reason} needs at least ${need.instances}${perZone ? ', one in each zone' : ''}` }));
      },
    },
    {
      id: 'unknown-reference',
      /**
       * Reports unit members, scale lines and run lines that name nothing in the imported model.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(S + W + g + (F + Q) · U) where S = services, W = workers, g = unit services, F = scale lines, Q = run lines, U = units
       * - Cyclomatic Complexity (CC): 3 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 3.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, services, workers }) => {
        if (!services) return [];
        const known = knownServices(services);
        const scales = own.scales
          .filter((s) => !unitNamed(own.units, s.target) && !known.has(s.target.toLowerCase()))
          .map((s) => ({ at: s, message: `${s.target} is neither a unit nor a service of the imported model. ${servicesHint(services)}` }));
        const runnable = new Set([...known, ...(workers || []).map((w) => w.toLowerCase()), 'api', 'core']);
        const runs = own.runs
          .filter((r) => !unitNamed(own.units, r.target) && !runnable.has(r.target.toLowerCase()))
          .map((r) => ({ at: r, message: `${r.target} is not a unit, service or worker of the imported model` }));
        return [...unknownServices(own.units, services), ...scales, ...runs];
      },
    },
  ],
  /**
   * Writes the units, scaling, compute, target and zones into the resolved fields.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O((g + F + Q) · i + (F + Q) · U) where g = unit services, F = scale lines, Q = run lines, U = units, i = ids
   * - Cyclomatic Complexity (CC): 7 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 7.0 measured; threshold <= 10
   * - Caching: none
   */
  resolve(own, fields, { ids } = {}) {
    fields.groupings.push(...own.units.map((u) => toGrouping(u, ids)));
    for (const s of own.scales) fields.scaling[targetKey(own.units, s.target, ids)] = s.instances;
    for (const r of own.runs) fields.compute[runKey(own.units, r.target, ids)] = { on: r.on, max: r.max };
    fields.target = own.target?.percent ?? null;
    fields.zones = own.zones?.count ?? null;
  },
};
