// arch.style: how components talk, what the stores keep, how the backend is split, and services that share a store.
import { MODES, PERSISTENCES, TOPOLOGIES } from '../../graph.js';
import { parseGrouping, groupingConflicts, unknownServices, toGrouping } from '../groupings.js';

const AXES = { mode: MODES, persistence: PERSISTENCES, topology: TOPOLOGIES };
const VALUES = Object.values(AXES).flat().join(', ');

export default {
  name: 'style',
  requires: [],
  /**
   * The empty state of the style module.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(1)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  init: () => ({ style: null, groups: [] }),
  statements: {
    /**
     * Reads the style line: the mode, persistence and topology.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(a) where a = values on the line
     * - Cyclomatic Complexity (CC): 8 measured; target <= 8
     * - Branch Coverage: 76.9% measured; target >= 90%, below target
     * - CRAP Score: 8.8 measured; threshold <= 10
     * - Caching: none
     */
    style(st, ctx) {
      const prev = ctx.own.style;
      if (prev) return ctx.fail(`style is already set on line ${prev.line}; write one style line`);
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
    /**
     * Reads a group line: services that share one store.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(k + s) where k = keys in the block, s = services listed
     * - Cyclomatic Complexity (CC): 1 measured; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
    group: (st, ctx) => parseGrouping(st, ctx, 'store', ctx.own.groups),
  },
  checks: [({ own }) => groupingConflicts(own.groups)],
  rules: [
    /**
     * Reports group members that are not services of the imported model.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(S + g) where S = services, g = grouped services, plus O(S) per unknown name for its hint
     * - Cyclomatic Complexity (CC): 1 measured; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
    { id: 'unknown-reference', check: ({ own, services }) => unknownServices(own.groups, services) },
  ],
  /**
   * An axis the style line leaves out keeps its default.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(G + g · i) where G = groups, g = grouped services, i = ids
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  resolve(own, fields, { ids } = {}) {
    for (const axis of Object.keys(AXES)) if (own.style?.[axis]) fields[axis] = own.style[axis];
    fields.groupings.push(...own.groups.map((g) => toGrouping(g, ids)));
  },
};
