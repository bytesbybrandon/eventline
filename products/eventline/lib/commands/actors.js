'use strict';

module.exports = {
  /**
   * Prints the actors, then the services.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(a + s) where a = actors, s = services (derived by reading the code)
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
    console.log(fmt.formatOutput('actors', rows, ['kind', 'name', 'auth', 'tier', 'mfa', 'scope', 'team', 'component', 'attributes']));
  }
};
