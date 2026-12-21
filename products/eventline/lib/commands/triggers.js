'use strict';

const Model = require('../model');

/* What each screen, endpoint, command line or agent exposes, and who uses it. */
/* The cells every trigger row shares. */
const cells = (t) => ({ trigger: t.name || '', part: t.part || '', type: t.type || '', route: t.route || '' });

/**
 * The listing's columns: returns when some command states @returns or @position, awaits when some read model states @awaits.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(c + v) where c = commands, v = read models (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 3.0 measured; threshold <= 15
 * - Caching: none
 */
function columns(model) {
  const extra = [...(Model.showsReturns(model) ? ['returns'] : []), ...(model.views.some((v) => v.awaits) ? ['awaits'] : [])];
  return ['trigger', 'part', 'type', 'route', 'actor', 'reaches', ...extra];
}

/* One row per command trigger; returns and awaits only when cols has them. */
const commandRows = (model, cols, opts) => model.commands.flatMap((c) => c.triggers.map((t) => ({ ...cells(t), actor: c.actor, reaches: `${Model.listed(model, opts, 'command', c)}()`, ...(cols.includes('returns') ? { returns: Model.responseText(c) } : {}), ...(cols.includes('awaits') ? { awaits: '' } : {}) })));

/* One row per read model trigger; returns and awaits only when cols has them. */
const viewRows = (model, cols, opts) => model.views.flatMap((v) => v.triggers.map((t) => ({ ...cells(t), actor: '', reaches: `read model ${Model.listed(model, opts, 'view', v)}`, ...(cols.includes('returns') ? { returns: '' } : {}), ...(cols.includes('awaits') ? { awaits: (v.awaits || []).join(', ') } : {}) })));

/**
 * One row per trigger, commands first.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(t) where t = triggers (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 1.0 measured; threshold <= 15
 * - Caching: none
 */
function rows(model, opts = {}) {
  const cols = columns(model);
  return [...commandRows(model, cols, opts), ...viewRows(model, cols, opts)];
}

module.exports = {
  rows,
  columns,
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
    console.log(fmt.formatOutput('triggers', rows(model, opts), columns(model)));
  }
};
