'use strict';

/* runRules: every rule with a check, each on its own namespace's view. */
const { KernelError, kernel, finding } = require('./diagnostics');
const { createView } = require('./overlay');

/**
 * A check returns [{ message, rule?, line?, endLine?, subject?, source? }]; rule may name another rule of its namespace,
 * so one pass can report several rules, all of its own rule's profile (no profile meaning core). With profiles, a rule that is off
 * is skipped without calling its check, so a check reporting another profile's rule would lose it: that is profile-outside.
 * A rule that throws, reports outside its namespace (rule-outside) or its profile (profile-outside), or reports a bad shape
 * (finding-shape) gives one rule-failed finding with that cause instead of its findings; the other rules still run.
 */
function runRules(registry, { model, overlays = {}, profiles } = {}) {
  const all = registry.rules();
  const byKey = new Map(all.map((r) => [`${r.namespace}.${r.id}`, r]));
  const out = [];
  for (const r of all) {
    if (typeof r.check !== 'function' || (profiles && !profiles.active(r.namespace, r.id))) continue;
    const own = r.profile || 'core';
    // One rule's findings are kept only when its whole run succeeds; any failure is one rule-failed and the next rule runs.
    const mine = [];
    try {
      const view = createView(registry, r.namespace, { model, overlays });
      for (const f of r.check(view) || []) {
        if (f.namespace !== undefined && f.namespace !== r.namespace) throw new KernelError([kernel(`Rule ${r.namespace}.${r.id} reported a finding for ${f.namespace}`, 'rule-outside')]);
        const id = f.rule || r.id;
        const rule = byKey.get(`${r.namespace}.${id}`);
        if (!rule) throw new KernelError([kernel(`Rule ${r.namespace}.${r.id} reported ${id}, which is not a rule of ${r.namespace}`, 'rule-outside')]);
        if ((rule.profile || 'core') !== own) throw new KernelError([kernel(`Rule ${r.namespace}.${r.id} reported ${r.namespace}.${id}, which is in profile ${rule.profile || 'core'}, not ${own}`, 'profile-outside')]);
        if (profiles && !profiles.active(r.namespace, id)) continue;
        mine.push(finding({
          ...f,
          rule: id,
          namespace: r.namespace,
          tier: rule.tier,
          severity: profiles ? profiles.severity(r.namespace, id) : rule.severity,
          category: rule.category,
        }));
      }
    } catch (err) {
      const known = err && err.name === 'KernelError' && err.findings[0];
      out.push(kernel(`Rule ${r.namespace}.${r.id} failed: ${known ? known.message : err && err.message}`, 'rule-failed', { line: null, endLine: null, subject: null, category: null, cause: known ? known.rule : 'thrown' }));
      continue;
    }
    out.push(...mine);
  }
  return out;
}

module.exports = { runRules };
