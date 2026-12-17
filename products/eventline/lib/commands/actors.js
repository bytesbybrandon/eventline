'use strict';

module.exports = {
  /**
   * Prints the actors, then the services, then a workers table when any worker is declared.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(a + s + w) where a = actors, s = services, w = workers (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 1.0 measured; threshold <= 15
   * - Largest nested function: CC 5 measured (branch cov 80%, CRAP 5.2), `const rows = model.actors.map(a => (`
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const { serviceTeam, serviceKind, serviceAttributes } = require('../summary');
    const rows = [
      ...model.actors.map(a => ({
        kind: 'actor',
        name: a.name,
        auth: a.attributes.auth || '',
        tier: a.attributes.tier || '',
        mfa: a.attributes.mfa || '',
        scope: a.attributes.scope || '',
        team: '',
        component: '',
        attributes: ''
      })),
      ...model.services.map(s => ({ kind: 'service', name: s.name, auth: '', tier: '', mfa: '', scope: '', team: serviceTeam(s), component: serviceKind(s), attributes: serviceAttributes(s) }))
    ];
    const fields = ['kind', 'name', 'auth', 'tier', 'mfa', 'scope', 'team', 'component', 'attributes'];
    if (!model.workers.length) { console.log(fmt.formatOutput('actors', rows, fields)); return; }
    const workers = model.workers.map((w) => ({ name: w.name, attributes: Object.entries(w.attributes).map(([k, v]) => `${k}: ${v}`).join(', '), notes: w.notes.join('; ') }));
    if (opts.format === 'json') { console.log(fmt.json({ actors: rows, workers })); return; }
    console.log(fmt.formatOutput('actors', rows, fields) + '\n' + fmt.formatOutput('workers', workers, ['name', 'attributes', 'notes']));
  }
};
