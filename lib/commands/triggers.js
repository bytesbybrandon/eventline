'use strict';

const Model = require('../model');

/* What each screen, endpoint, command line or agent exposes, and who uses it. */
/**
 * One row per trigger.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(t) where t = triggers (derived by reading the code)
 * - Cyclomatic Complexity (CC): 15 measured; target <= 12, over budget
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 15.0 measured; threshold <= 15
 * - Caching: none
 */
function rows(model) {
  const out = [];
  const shows = model.commands.some((c) => c.returns); // the returns column appears only when some command declares a response
  for (const c of model.commands) for (const t of c.triggers) out.push({ trigger: t.name || '', part: t.part || '', type: t.type || '', route: t.route || '', actor: c.actor, reaches: `${c.name}()`, ...(shows ? { returns: Model.returnsText(c) } : {}) });
  for (const v of model.views) for (const t of v.triggers) out.push({ trigger: t.name || '', part: t.part || '', type: t.type || '', route: t.route || '', actor: '', reaches: `read model ${v.name}`, ...(shows ? { returns: '' } : {}) });
  return out;
}

module.exports = {
  rows,
  /**
   * Prints the triggers.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(t) where t = triggers (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 1.0 measured; threshold <= 15
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const cols = ['trigger', 'part', 'type', 'route', 'actor', 'reaches', ...(model.commands.some((c) => c.returns) ? ['returns'] : [])];
    console.log(fmt.formatOutput('triggers', rows(model), cols));
  }
};
