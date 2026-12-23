// Until @productline/kernel ships: the shapes every productline extension shares (see
// docs/productline-extension-proposal.md). Nothing here knows about archline, so the folder can move out unchanged.

export const TIERS = ['invariant', 'core', 'extension'];
export const SEVERITIES = ['error', 'warn', 'info'];

// One finding shape for every product. Rule ids are always namespaced.
export function diagnostic({ namespace, rule, tier, severity, message, line = null, endLine = line, file = null }) {
  if (!TIERS.includes(tier)) throw new Error(`Unknown tier "${tier}"`);
  if (!SEVERITIES.includes(severity)) throw new Error(`Unknown severity "${severity}"`);
  return { severity, rule: `${namespace}.${rule}`, tier, message, source: { file, line, endLine } };
}

export const hasErrors = (diagnostics) => diagnostics.some((d) => d.severity === 'error');

// A module owns its statements, its slice of the overlay, its rules and how the overlay shapes the result.
export function defineModule(m) {
  if (typeof m.name !== 'string' || !m.name) throw new Error('A module needs a name');
  if (!Array.isArray(m.requires)) throw new Error(`Module ${m.name} must list what it requires`);
  if (typeof m.init !== 'function' || typeof m.resolve !== 'function') throw new Error(`Module ${m.name} needs init and resolve`);
  for (const [kw, parse] of Object.entries(m.statements || {})) {
    if (typeof parse !== 'function') throw new Error(`Statement ${kw} of module ${m.name} has no parser`);
  }
  for (const r of m.rules || []) {
    if (!TIERS.includes(r.tier) || !SEVERITIES.includes(r.severity) || typeof r.check !== 'function') throw new Error(`Rule ${r.id} of module ${m.name} is malformed`);
  }
  return Object.freeze({ statements: {}, rules: [], ...m });
}

// Modules are listed in dependency order: a module may require only modules listed before it, so cycles can't happen.
export function defineExtension({ namespace, version, modules }) {
  const names = new Set();
  const owners = new Map();
  for (const m of modules) {
    for (const r of m.requires) if (!names.has(r)) throw new Error(`Module ${m.name} requires ${r}, which must be listed before it`);
    for (const kw of Object.keys(m.statements)) {
      if (owners.has(kw)) throw new Error(`Statement ${kw} belongs to both ${owners.get(kw).name} and ${m.name}`);
      owners.set(kw, m);
    }
    names.add(m.name);
  }
  return Object.freeze({ namespace, version, modules, moduleOf: (keyword) => owners.get(keyword) });
}
