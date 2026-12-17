'use strict';

/* resolveProfiles: which rules run under a list of profiles, and at what severity. The only place profiles are composed. */
const { KernelError, kernel } = require('./diagnostics');

const full = (name) => (name.includes(':') ? name : `eventline:${name}`);
const alwaysOn = (rule) => !rule.profile || rule.profile === 'core';

function resolveProfiles(registry, names) {
  const defs = registry.profiles();
  const order = [];
  const seen = new Set();
  const apply = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const inc of defs.get(name).includes || []) apply(inc);
    order.push(name);
  };
  for (const n of names) {
    const name = full(n);
    if (!defs.has(name)) throw new KernelError([kernel(`Unknown profile "${n}". Loaded profiles: ${[...defs.keys()].join(', ')}`, 'profile-unknown')]);
    apply(name);
  }

  const rules = new Map(registry.rules().map((r) => [`${r.namespace}.${r.id}`, r]));
  const turnedOn = (name) => {
    const out = new Set();
    const walk = (n) => {
      if (out.has(n)) return;
      out.add(n);
      for (const inc of defs.get(n).includes || []) walk(inc);
    };
    walk(name);
    return out;
  };
  const active = new Set();
  for (const [key, r] of rules) if (alwaysOn(r) || seen.has(`${r.namespace}:${r.profile}`)) active.add(key);

  const level = new Map([...rules].map(([key, r]) => [key, r.severity]));
  for (const name of order) {
    const p = defs.get(name);
    if (p.demote === 'info') {
      const brought = new Set([...turnedOn(name)].filter((n) => n !== name));
      for (const [key, r] of rules) if (!alwaysOn(r) && brought.has(`${r.namespace}:${r.profile}`)) level.set(key, 'info');
    }
    for (const [key, sev] of Object.entries(p.severity || {})) level.set(key, sev);
  }

  return Object.freeze({
    names: Object.freeze(order),
    active: (ns, rule) => active.has(`${ns}.${rule}`),
    severity: (ns, rule) => level.get(`${ns}.${rule}`),
  });
}

module.exports = { resolveProfiles };
