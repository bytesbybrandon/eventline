'use strict';

/* createRegistry: one check of a whole extension set, then a load order over requires. */
const { defineExtension, defineHost } = require('./extension');
const { KernelError, kernel } = require('./diagnostics');
const { parseVersion, satisfies } = require('./version');
const { list } = require('./words');

const split = (text, sep) => {
  const i = text.indexOf(sep);
  return i < 0 ? [null, text] : [text.slice(0, i), text.slice(i + 1)];
};

/* Each cycle once, written from the member listed first, following requires. */
function cycles(left, byNs) {
  const out = [];
  const seen = new Set();
  const index = new Map(left.map((d, i) => [d.namespace, i]));
  for (const start of left) {
    const path = [];
    const walk = (ns) => {
      const at = path.indexOf(ns);
      if (at >= 0) {
        const cyc = path.slice(at);
        const first = cyc.reduce((a, b) => (index.get(a) <= index.get(b) ? a : b));
        const r = cyc.indexOf(first);
        const ordered = [...cyc.slice(r), ...cyc.slice(0, r)];
        const id = [...ordered].sort().join(' ');
        if (!seen.has(id)) { seen.add(id); out.push(ordered); }
        return;
      }
      if (!index.has(ns)) return;
      path.push(ns);
      for (const req of Object.keys(byNs.get(ns).requires)) walk(req);
      path.pop();
    };
    walk(start.namespace);
  }
  return out;
}

const cycleMessage = (c) => (c.length === 2
  ? `Extensions ${c[0]} and ${c[1]} require each other`
  : `Extensions ${list(c)} require each other: ${c.map((ns, i) => `${ns} requires ${c[(i + 1) % c.length]}`).join(', ')}`);

/**
 * The extension set checked as a whole: every problem goes into one KernelError.
 * host is the definition of the namespace the host supplies (eventline), the only way into a reserved namespace.
 */
function createRegistry(extensions, { host } = {}) {
  const problems = [];
  // Every definition is checked, so one error lists every problem in the set.
  const valid = (define, def) => {
    try {
      return define(def);
    } catch (err) {
      if (err.name !== 'KernelError') throw err;
      problems.push(...err.findings);
      return null;
    }
  };
  const hostDef = host ? valid(defineHost, host) : null;
  const defs = [];
  for (const e of extensions) {
    // Claiming the host's (reserved) namespace is a namespace defined twice, not a malformed definition.
    if (hostDef && e && e.namespace === hostDef.namespace) problems.push(kernel(`Namespace ${e.namespace} is defined twice`, 'namespace-twice'));
    else {
      const d = valid(defineExtension, e);
      if (d) defs.push(d);
    }
  }
  const all = hostDef ? [hostDef, ...defs] : defs;
  const byNs = new Map();
  for (const d of all) {
    if (byNs.has(d.namespace)) problems.push(kernel(`Namespace ${d.namespace} is defined twice`, 'namespace-twice'));
    else byNs.set(d.namespace, d);
  }

  for (const d of all) {
    for (const name of Object.keys(d.profiles)) {
      const [ns] = split(name, ':');
      if (ns && ns !== d.namespace) problems.push(kernel(`Extension ${d.namespace} defines a profile for ${ns}`, 'outside-namespace'));
    }
    for (const r of d.rules) {
      const [ns] = split(r.id, '.');
      if (ns && ns !== d.namespace) problems.push(kernel(`Extension ${d.namespace} defines a rule for ${ns}`, 'outside-namespace'));
    }
    for (const [ns, range] of Object.entries(d.requires)) {
      const dep = byNs.get(ns);
      if (!dep) problems.push(kernel(`Extension ${d.namespace} requires ${ns} ${range}, and ${ns} is not loaded`, 'requirement-missing'));
      else if (!satisfies(parseVersion(dep.version), range)) problems.push(kernel(`Extension ${d.namespace} requires ${ns} ${range}, and ${ns} ${dep.version} is loaded`, 'requirement-range'));
    }
  }

  // Load order: repeated passes, each placing the first extension whose requirements are all placed; ties keep the given order.
  const placed = new Set(hostDef ? [hostDef.namespace] : []);
  const order = [];
  let left = defs.filter((d) => byNs.get(d.namespace) === d);
  for (let moved = true; moved && left.length;) {
    moved = false;
    const next = left.find((d) => Object.keys(d.requires).every((ns) => placed.has(ns) || !byNs.has(ns)));
    if (next) { order.push(next); placed.add(next.namespace); left = left.filter((d) => d !== next); moved = true; }
  }
  for (const c of cycles(left, byNs)) problems.push(kernel(cycleMessage(c), 'extension-cycle'));

  const readable = (ns) => {
    const out = new Set();
    const add = (n) => {
      if (out.has(n)) return;
      out.add(n);
      const d = byNs.get(n);
      if (d) for (const r of Object.keys(d.requires)) add(r);
    };
    add(ns);
    return [...out];
  };
  const ruleOf = (ns, id) => {
    const d = byNs.get(ns);
    return d && d.rules.find((r) => r.id === id);
  };
  const profiles = new Map();
  for (const d of all) for (const [name, p] of Object.entries(d.profiles)) profiles.set(name.includes(':') ? name : `${d.namespace}:${name}`, p);

  for (const d of all) {
    const may = readable(d.namespace);
    for (const [name, p] of Object.entries(d.profiles)) {
      const full = `${d.namespace}:${split(name, ':')[1]}`;
      for (const inc of p.includes || []) {
        const [ns] = split(inc, ':');
        if (!may.includes(ns)) problems.push(kernel(`Profile ${full} includes ${inc}, and ${d.namespace} does not require ${ns}`, 'profile-outside'));
        else if (!profiles.has(inc)) problems.push(kernel(`Profile ${full} includes ${inc}, which is not loaded`, 'profile-unknown'));
      }
      for (const key of Object.keys(p.severity || {})) {
        const [ns, id] = split(key, '.');
        const rule = ruleOf(ns, id);
        if (!may.includes(ns)) problems.push(kernel(`Profile ${full} sets ${key}, and ${d.namespace} does not require ${ns}`, 'profile-outside'));
        else if (!rule) problems.push(kernel(`Profile ${full} sets ${key}, which is not a rule`, 'profile-rule-unknown'));
        else if (rule.tier === 'invariant') problems.push(kernel(`Profile ${full} cannot change invariant ${key}`, 'profile-invariant'));
      }
    }
  }
  if (problems.length) throw new KernelError(problems);

  const loaded = Object.freeze(order);
  return Object.freeze({
    host: hostDef,
    extensions: loaded,
    get: (ns) => byNs.get(ns),
    readable,
    rules: () => [...(hostDef ? [hostDef] : []), ...loaded].flatMap((d) => d.rules.map((r) => ({ namespace: d.namespace, ...r }))),
    profiles: () => new Map(profiles),
  });
}

module.exports = { createRegistry };
