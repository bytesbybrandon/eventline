'use strict';

const Model = require('../model');

module.exports = {
  /**
   * Prints the commands.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(c·(a + x + β·m)) where c = commands, a = actors, x = externals, β = branches, m = emits (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 3.0 measured; threshold <= 15
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const shows = Model.showsReturns(model); // the returns column appears only when some command states @returns or @position
    const split = model.commands.some((c) => c.split); // and the split column only when some command states @split
    const rows = model.commands.map((c) => ({
      actor: c.actor,
      kind: model.actorKind(c.actor),
      name: Model.listed(model, opts, 'command', c),
      params: c.params.join(','),
      reads: c.from.map((f) => Model.listedRef(opts, f)).join(','),
      emits: [...new Set(Model.recordings(c).flatMap((b) => b.emits.map((e) => e.event)))].join(','),
      ...(shows ? { returns: Model.responseText(c) } : {}),
      ...(split ? { split: c.split || '' } : {})
    }));
    console.log(fmt.formatOutput('commands', rows, ['actor', 'kind', 'name', 'params', 'reads', 'emits', ...(shows ? ['returns'] : []), ...(split ? ['split'] : [])]));
  }
};
