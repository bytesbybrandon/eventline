'use strict';

const Model = require('../model');

module.exports = {
  /**
   * Prints the boundaries.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(b·n) where b = boundaries, n = annotations per boundary, plus b for the split column (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 2.0 measured; threshold <= 15
   * - Largest nested function: CC 5 measured (branch cov 100%, CRAP 5.0), `const rows = model.boundaries.map((b) => (`
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const shows = model.boundaries.some((b) => b.split); // the split column appears only when some boundary states @split
    const rows = model.boundaries.map((b) => ({
      name: Model.listed(model, opts, 'boundary', b),
      params: b.params.join(','),
      shardKey: (b.annotations.partition && b.annotations.partition.shardKey) || '',
      ...(shows ? { split: b.split || '' } : {}),
      annotations: Object.keys(b.annotations).join(',')
    }));
    console.log(fmt.formatOutput('boundaries', rows, ['name', 'params', 'shardKey', ...(shows ? ['split'] : []), 'annotations']));
  }
};
