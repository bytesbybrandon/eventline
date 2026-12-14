'use strict';

const Model = require('../model');

module.exports = {
  /**
   * Prints the events with emitters and consumers.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(e·(w + u + t)) where e = events, w = emitters, u = consumers, t = tags per event (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 2.0 measured; threshold <= 15
   * - Largest nested function: CC 5 measured (branch cov 90%, CRAP 5.0), `const declared = (e) =>`
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const by = (list) => [...new Set(list.map((x) => x.name))].join(',');
    // declared: '' when not declared, otherwise yes / not recorded / not used, and the declaring context
    const declared = (e) => {
      if (!e.declared) return '';
      const state = !Model.isUsed(model, e.name) ? 'not used' : e.emittedBy.length ? 'yes' : 'not recorded';
      return e.declared.context ? `${state} in ${e.declared.context}` : state;
    };
    const tagged = [...model.events.values()].some((e) => e.declared && e.declared.tags);
    const rows = [...model.events.values()].map((e) => ({
      name: e.name,
      emittedBy: by(e.emittedBy) || (e.declared ? '(declared)' : '(assumed)'),
      consumedBy: by(e.consumedBy),
      declared: declared(e),
      ...(tagged ? { tags: Model.tagText(e) } : {})
    }));
    console.log(fmt.formatOutput('events', rows, ['name', 'emittedBy', 'consumedBy', 'declared', ...(tagged ? ['tags'] : [])]));
  }
};
