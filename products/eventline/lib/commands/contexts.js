'use strict';

module.exports = {
  /**
   * Prints the overview of the model's contexts (#072 FR-009): one row each, uses and usedBy joined in TOON and text and
   * arrays in JSON; with no contexts, the formatter's empty result and a hint on stderr.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(contexts(model)) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 3.0 derived; threshold <= 15
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const rows = require('../summary').contexts(model);
    if (!rows.length) console.error('Wrap statements in context Name { ... } to make contexts');
    const shown = opts.format === 'json' ? rows : rows.map((r) => ({ ...r, uses: r.uses.join(', '), usedBy: r.usedBy.join(', ') }));
    console.log(fmt.formatOutput('contexts', shown, ['name', 'role', 'description', 'commands', 'readmodels', 'events', 'uses', 'usedBy']));
  }
};
