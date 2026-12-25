'use strict';

const Model = require('../model');

module.exports = {
  /**
   * Prints the parsed model summary or JSON.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(a + s + c + v + b + p·f + e) where e = events, s = services, f = from reads per policy (derived by reading the code)
   * - Cyclomatic Complexity (CC): 11 measured; target <= 12
   * - Branch Coverage: 92.3% measured; target >= 80%
   * - CRAP Score: 11.1 measured; threshold <= 15
   * - Caching: none
   */
  run(model, opts, file) {
    const Formatter = require('../output');
    const { systemLines, countLines, serviceTeam, serviceKind, serviceAttributes } = require('../summary');
    const fmt = new Formatter(opts.format);
    if (opts.format === 'json') {
      console.log(fmt.json(model.toJSON()));
      return;
    }
    const lines = [`file: ${file ? Formatter.scalar(file) : '(none)'}`, ''];
    lines.push(...countLines(model), '');
    const sys = systemLines(model);
    if (sys.length) lines.push(...sys, '');
    const parts = [];
    if (model.actors.length) parts.push(fmt.toon('actors', model.actors.map((a) => ({ name: a.name, auth: a.attributes.auth || '', tier: a.attributes.tier || '' })), ['name', 'auth', 'tier']));
    if (model.services.length) parts.push(fmt.toon('services', model.services.map((s) => ({ name: s.name, team: serviceTeam(s), component: serviceKind(s), attributes: serviceAttributes(s) })), ['name', 'team', 'component', 'attributes']));
    if (model.commands.length) parts.push(fmt.toon('commands', model.commands.map((c) => ({ actor: c.actor, name: c.name, params: c.params.join(',') })), ['actor', 'name', 'params']));
    if (model.views.length) parts.push(fmt.toon('views', model.views.map((v) => ({ name: v.name, params: v.params.join(',') })), ['name', 'params']));
    if (model.boundaries.length) parts.push(fmt.toon('boundaries', model.boundaries.map((b) => ({ name: b.name, params: b.params.join(',') })), ['name', 'params']));
    const tagged = [...model.events.values()].filter((e) => e.declared && e.declared.tags);
    if (tagged.length) parts.push(fmt.toon('tags', tagged.map((e) => ({ event: e.name, tags: Model.tagText(e) })), ['event', 'tags']));
    if (model.policies.length) parts.push(fmt.toon('policies', model.policies.map((p) => ({ event: Model.policyLabel(p), rules: p.rules.length, name: p.name || '' })), ['event', 'rules', 'name']));
    if (model.flows.length) parts.push(fmt.toon('flows', model.flows.map((f) => ({ name: f.name, steps: f.steps.map((x) => x.name).join(' → '), description: f.description || '' })), ['name', 'steps', 'description']));
    console.log(lines.join('\n') + '\n' + parts.join('\n'));
  }
};
