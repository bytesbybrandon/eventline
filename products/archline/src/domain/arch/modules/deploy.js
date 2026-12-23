// arch.deploy: services shipped as one unit, fixed instance counts, what runs each piece (containers or functions), and
// the availability target and zones of the whole system. Reads style's groups so names stay unique.
import { MAX_INSTANCES } from '../../graph.js';
import { TARGET_HINT, ZONES_HINT, isZones, minimumFor, parseTarget } from '../../availability.js';
import { RUNTIMES, MAX_CONCURRENCY, defaultRuntime } from '../../compute.js';
import { isName } from '../lexer.js';
import { parseGrouping, groupingConflicts, unknownServices, toGrouping, serviceKey, knownServices, servicesHint } from '../groupings.js';

const unitNamed = (units, name) => units.find((u) => u.label.toLowerCase() === String(name).toLowerCase());

// What a scale line sizes: a unit (by its name) before a service.
export const targetKey = (units, name) => {
  const unit = unitNamed(units, name);
  return unit ? `og:${unit.id}` : serviceKey(name);
};

// What a run line is about: a unit before a service, a worker, or the reserved names API and Core (see computeKey).
export const runKey = (units, name) => {
  const unit = unitNamed(units, name);
  return unit ? `og:${unit.id}` : String(name).toLowerCase();
};

// Each later item whose key was already used, reported against the first.
export const repeated = (list, keyOf, message) => {
  const seen = new Map();
  return list.flatMap((x) => {
    const prev = seen.get(keyOf(x));
    if (!prev) { seen.set(keyOf(x), x); return []; }
    return [{ at: x, message: message(x, prev) }];
  });
};

// The run line of a service, unit or worker: its own, else that of the unit it is deployed in (spec 009 B3).
export const runFor = (units, runs, name) => {
  const unit = units.find((u) => u.services.some((s) => s.toLowerCase() === String(name).toLowerCase()));
  return runs.find((r) => runKey(units, r.target) === runKey(units, name)) ?? (unit && runs.find((r) => runKey(units, r.target) === `og:${unit.id}`));
};

const onFunctions = (own, required, name) => (runFor(own.units, own.runs, name)?.on ?? defaultRuntime(required.style.style?.topology)) === 'functions';

export default {
  name: 'deploy',
  requires: ['style'],
  init: () => ({ units: [], scales: [], runs: [], target: null, zones: null }),
  statements: {
    unit: (st, ctx) => parseGrouping(st, ctx, 'deployment', ctx.own.units),
    target(st, ctx) {
      const prev = ctx.own.target;
      if (prev) return ctx.fail(`target is already set on line ${prev.line}`);
      const percent = st.args.length === 1 && !st.block ? parseTarget(st.args[0].v) : null;
      if (percent === null) return ctx.fail(TARGET_HINT);
      ctx.own.target = { percent, line: st.line, endLine: st.endLine };
    },
    zones(st, ctx) {
      const prev = ctx.own.zones;
      if (prev) return ctx.fail(`zones is already set on line ${prev.line}`);
      const count = st.args.length === 1 && !st.block && /^\d+$/.test(st.args[0].v) ? Number(st.args[0].v) : NaN;
      if (!isZones(count)) return ctx.fail(ZONES_HINT);
      ctx.own.zones = { count, line: st.line, endLine: st.endLine };
    },
    scale(st, ctx) {
      const [target, how, count, ...rest] = st.args;
      if (!isName(target) || how?.t !== 'word') return ctx.fail('scale needs a service or unit and a count, such as scale TweetFeed fixed 3');
      if (how.v !== 'fixed') return ctx.fail(`"${how.v}" scaling isn't available yet; write scale ${target.v} fixed <count>`);
      const n = count?.t === 'word' && /^\d+$/.test(count.v) ? Number(count.v) : NaN;
      if (rest.length || !Number.isInteger(n) || n < 1 || n > MAX_INSTANCES) return ctx.fail(`scale ${target.v} fixed takes a whole number from 1 to ${MAX_INSTANCES}`);
      ctx.own.scales.push({ target: target.v, instances: n, line: st.line, endLine: st.endLine });
    },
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
    // Conflicts between two groups are style's to report.
    ({ own, required }) => groupingConflicts([...required.style.groups, ...own.units])
      .filter((c) => c.at.share === 'deployment' || c.other.share === 'deployment'),
    ({ own }) => [
      ...repeated(own.scales, (s) => targetKey(own.units, s.target), (s, prev) => `${s.target} is already scaled on line ${prev.line}`),
      ...repeated(own.runs, (r) => runKey(own.units, r.target), (r, prev) => `${r.target} already has a run line on line ${prev.line}`),
    ],
  ],
  rules: [
    {
      id: 'scale-ignored',
      check: ({ own, required }) => own.scales
        .filter((s) => onFunctions(own, required, s.target))
        .map((s) => ({ at: s, message: `${s.target} runs on functions, which scale on their own, so this count isn't used` })),
    },
    {
      id: 'scale-below-target',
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
  resolve(own, fields) {
    fields.groupings.push(...own.units.map(toGrouping));
    for (const s of own.scales) fields.scaling[targetKey(own.units, s.target)] = s.instances;
    for (const r of own.runs) fields.compute[runKey(own.units, r.target)] = { on: r.on, max: r.max };
    fields.target = own.target?.percent ?? null;
    fields.zones = own.zones?.count ?? null;
  },
};
