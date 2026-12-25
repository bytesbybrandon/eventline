'use strict';

const { RULES } = require('../rules');
const { resolve } = require('../rules/profiles');

/* A loaded extension's rules as the listing shows them: the catalogue's fields, no check (#160). */
const extensionRules = (registry) => registry.extensions.flatMap((d) => d.rules.map((r) => ({
  id: r.id, namespace: d.namespace, tier: r.tier, profile: r.profile || 'core', severity: r.severity, category: r.category, title: r.title, why: r.why, fix: r.fix,
})));

module.exports = {
  /**
   * Prints the rule catalogue, and the rules of every extension given with --extension (#160).
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(R) where R = rules in the catalogue and the loaded extensions (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 derived by reading the code; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 6.0 derived; threshold <= 15
   * - Caching: none
   */
  run(opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    let rules = RULES;
    try {
      const extensions = (opts.extension || []).map((name) => require('../folder').requireExtension(name, process.cwd()));
      const registry = extensions.length ? require('../rules/extensions').registryFor(extensions) : null;
      if (registry) rules = [...RULES, ...extensionRules(registry)];
      if (opts.profile) {
        resolve([opts.profile], registry); // an unknown profile stops here, with the loaded profiles named
        const [ns, name] = opts.profile.includes(':') ? opts.profile.split(':') : ['eventline', opts.profile];
        rules = rules.filter((r) => r.namespace === ns && r.profile === name);
      }
    } catch (err) {
      console.error(`error: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    if (opts.format === 'json') { console.log(fmt.json(rules)); return; }
    console.log(fmt.formatOutput('rules', rules, ['id', 'namespace', 'tier', 'profile', 'severity', 'category', 'title']));
    console.log(Formatter.hints(['Run `eventline-axi validate <file> --profile eventmodeling` to apply the guidelines']).join('\n') + '\n');
  },
};
