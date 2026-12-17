// arch.style: how components talk, what the stores keep, how the backend is split, and services that share a store.
import { defineModule } from '../../kernel/index.js';
import { MODES, PERSISTENCES, TOPOLOGIES } from '../../domain/graph.js';
import { parseGrouping, groupingConflicts, unknownServices, toGrouping } from '../groupings.js';

const AXES = { mode: MODES, persistence: PERSISTENCES, topology: TOPOLOGIES };
const VALUES = Object.values(AXES).flat().join(', ');

export default defineModule({
  name: 'style',
  requires: [],
  init: () => ({ style: null, groups: [] }),
  statements: {
    style(st, ctx) {
      const prev = ctx.own.style;
      if (prev) return ctx.fail(`style is already set on line ${prev.line}; write one style line`, 'duplicate-statement');
      if (!st.args.length) return ctx.fail(`style needs values, such as style eda event-sourced monolith. Values: ${VALUES}`);
      const style = { line: st.line, endLine: st.endLine };
      for (const tk of st.args) {
        const axis = tk.t === 'word' ? Object.keys(AXES).find((a) => AXES[a].includes(tk.v)) : undefined;
        if (!axis) return ctx.fail(`"${tk.v ?? tk.t}" is not a style value. Use: ${VALUES}`);
        if (style[axis]) return ctx.fail(`style sets the ${axis} twice: ${style[axis]} and ${tk.v}`);
        style[axis] = tk.v;
      }
      ctx.own.style = style;
    },
    group: (st, ctx) => parseGrouping(st, ctx, 'store', ctx.own.groups),
  },
  rules: [
    { id: 'grouping-conflict', tier: 'invariant', severity: 'error', check: ({ own }) => groupingConflicts(own.groups) },
    { id: 'unknown-reference', tier: 'extension', severity: 'warn', check: ({ own, services }) => unknownServices(own.groups, services) },
  ],
  // An axis the style line leaves out keeps its default.
  resolve(own, fields) {
    for (const axis of Object.keys(AXES)) if (own.style?.[axis]) fields[axis] = own.style[axis];
    fields.groupings.push(...own.groups.map(toGrouping));
  },
});
