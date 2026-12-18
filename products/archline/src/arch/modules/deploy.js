// arch.deploy: services shipped as one unit, and fixed instance counts. Reads style's groups so names stay unique.
import { defineModule } from '../../kernel/index.js';
import { MAX_INSTANCES } from '../../domain/graph.js';
import { isName } from '../lexer.js';
import { parseGrouping, groupingConflicts, unknownServices, toGrouping, serviceKey, knownServices, servicesHint } from '../groupings.js';

const unitNamed = (units, name) => units.find((u) => u.label.toLowerCase() === String(name).toLowerCase());

// What a scale line sizes: a unit (by its name) before a service.
export const targetKey = (units, name) => {
  const unit = unitNamed(units, name);
  return unit ? `og:${unit.id}` : serviceKey(name);
};

export default defineModule({
  name: 'deploy',
  requires: ['style'],
  init: () => ({ units: [], scales: [] }),
  statements: {
    unit: (st, ctx) => parseGrouping(st, ctx, 'deployment', ctx.own.units),
    scale(st, ctx) {
      const [target, how, count, ...rest] = st.args;
      if (!isName(target) || how?.t !== 'word') return ctx.fail('scale needs a service or unit and a count, such as scale TweetFeed fixed 3');
      if (how.v !== 'fixed') return ctx.fail(`"${how.v}" scaling isn't available yet; write scale ${target.v} fixed <count>`);
      const n = count?.t === 'word' && /^\d+$/.test(count.v) ? Number(count.v) : NaN;
      if (rest.length || !Number.isInteger(n) || n < 1 || n > MAX_INSTANCES) return ctx.fail(`scale ${target.v} fixed takes a whole number from 1 to ${MAX_INSTANCES}`);
      ctx.own.scales.push({ target: target.v, instances: n, line: st.line, endLine: st.endLine });
    },
  },
  rules: [
    {
      id: 'grouping-conflict', tier: 'invariant', severity: 'error',
      // Conflicts between two groups are style's to report.
      check: ({ own, required }) => groupingConflicts([...required.style.groups, ...own.units])
        .filter((c) => c.at.share === 'deployment' || c.other.share === 'deployment'),
    },
    {
      id: 'duplicate-statement', tier: 'invariant', severity: 'error',
      check: ({ own }) => {
        const seen = new Map();
        return own.scales.flatMap((s) => {
          const key = targetKey(own.units, s.target);
          const prev = seen.get(key);
          if (!prev) { seen.set(key, s); return []; }
          return [{ at: s, message: `${s.target} is already scaled on line ${prev.line}` }];
        });
      },
    },
    {
      id: 'unknown-reference', tier: 'extension', severity: 'warn',
      check: ({ own, services }) => {
        if (!services) return [];
        const known = knownServices(services);
        const scales = own.scales
          .filter((s) => !unitNamed(own.units, s.target) && !known.has(s.target.toLowerCase()))
          .map((s) => ({ at: s, message: `${s.target} is neither a unit nor a service of the imported model. ${servicesHint(services)}` }));
        return [...unknownServices(own.units, services), ...scales];
      },
    },
  ],
  // A unit's count applies to each member that has no scale line of its own; the unit key stays for the UI.
  resolve(own, fields) {
    fields.groupings.push(...own.units.map(toGrouping));
    for (const s of own.scales) fields.scaling[targetKey(own.units, s.target)] = s.instances;
    for (const u of own.units.map(toGrouping)) {
      const n = fields.scaling[`og:${u.id}`];
      if (n !== undefined) for (const k of u.services) if (fields.scaling[k] === undefined || !own.scales.some((s) => targetKey(own.units, s.target) === k)) fields.scaling[k] = n;
    }
  },
});
