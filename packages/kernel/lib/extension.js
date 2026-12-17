'use strict';

/* defineExtension and the host definition: validate the shape, return it frozen. */
const { isId } = require('./id-form');
const { KINDS } = require('./ids');
const { KernelError, kernel, TIERS, SEVERITIES } = require('./diagnostics');
const { parseVersion, parseRange } = require('./version');

const RESERVED = ['eventline', 'kernel'];
const NAME = /^[A-Za-z_][\w-]*$/;
const SCOPED = (sep) => new RegExp(`^(?:([a-z][a-z0-9-]{0,63})\\${sep})?([a-z][a-z0-9-]{0,63})$`);
const RULE_ID = SCOPED('.');
const PROFILE_NAME = SCOPED(':');
const PROFILE_REF = /^[a-z][a-z0-9-]{0,63}:[a-z][a-z0-9-]{0,63}$/;
const RULE_REF = /^[a-z][a-z0-9-]{0,63}\.[a-z][a-z0-9-]{0,63}$/;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isFn = (v) => typeof v === 'function';
const text = (v) => typeof v === 'string' && v.trim() !== '';

/* Plain data copied and frozen; functions kept as they are. */
function freeze(v) {
  if (Array.isArray(v)) return Object.freeze(v.map(freeze));
  if (isObject(v)) return Object.freeze(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, freeze(x)])));
  return v;
}

function parser(where, v, bad) {
  if (!isObject(v) || !isFn(v.parse)) bad(`${where} needs a parse(text, ctx) function`);
}

function checkRule(ns, r, i, host, seen, bad) {
  const at = `rules[${i}]`;
  if (!isObject(r)) return bad(`${at} must be an object`);
  const m = typeof r.id === 'string' && RULE_ID.exec(r.id);
  if (!m) return bad(`${at} needs an id in the id form, such as unit-mixed-profile`);
  if (seen.has(r.id)) bad(`Rule ${r.id} is defined twice`);
  seen.add(r.id);
  const tiers = host ? TIERS : TIERS.filter((t) => t !== 'invariant');
  if (!tiers.includes(r.tier)) bad(`Rule ${r.id} needs a tier: ${tiers.join(' or ')}${host ? '' : '; only the host defines invariants'}`);
  if (!SEVERITIES.includes(r.severity)) bad(`Rule ${r.id} needs a severity: ${SEVERITIES.join(', ')}`);
  for (const k of ['category', 'title', 'why', 'fix']) if (!text(r[k])) bad(`Rule ${r.id} needs a ${k}`);
  if (!host && !isFn(r.check)) bad(`Rule ${r.id} needs a check(view) function`);
  if (host && r.check !== undefined && !isFn(r.check)) bad(`Rule ${r.id}: check must be a function`);
  if (r.profile !== undefined && !(typeof r.profile === 'string' && isId(r.profile))) bad(`Rule ${r.id}: profile must be a profile name of ${ns}, or core`);
}

function checkProfile(name, p, bad) {
  if (!PROFILE_NAME.test(name)) return bad(`Profile ${name} needs a name in the id form`);
  if (!isObject(p)) return bad(`Profile ${name} must be an object`);
  if (p.includes !== undefined && !(Array.isArray(p.includes) && p.includes.every((x) => typeof x === 'string' && PROFILE_REF.test(x)))) bad(`Profile ${name}: includes is a list of namespace:name`);
  if (p.severity !== undefined) {
    if (!isObject(p.severity)) bad(`Profile ${name}: severity maps namespace.rule to a level`);
    else for (const [k, v] of Object.entries(p.severity)) {
      if (!RULE_REF.test(k)) bad(`Profile ${name}: severity key ${k} must be namespace.rule`);
      if (!SEVERITIES.includes(v)) bad(`Profile ${name}: ${k} must be ${SEVERITIES.join(', ')}`);
    }
  }
  if (p.demote !== undefined && p.demote !== 'info') bad(`Profile ${name}: demote can only be info`);
}

function checkRequires(requires, bad) {
  if (requires === undefined) return;
  if (!isObject(requires)) return bad('requires maps a namespace to a version range');
  for (const [k, v] of Object.entries(requires)) {
    if (!isId(k)) bad(`requires names "${k}", which is not a namespace`);
    if (!parseRange(v)) bad(`Range "${v}" for ${k} is not a version, ^range or ~range`);
  }
}

function checkAnnotations(annotations, bad) {
  if (annotations === undefined) return;
  if (!isObject(annotations)) return bad('annotations maps a name to { on, parse }');
  for (const [name, a] of Object.entries(annotations)) {
    if (!NAME.test(name)) bad(`Annotation ${name} needs a name of letters, digits, _ and -`);
    parser(`Annotation ${name}`, a, bad);
    if (isObject(a) && a.on !== undefined && !(Array.isArray(a.on) && a.on.length && a.on.every((k) => KINDS.includes(k)))) bad(`Annotation ${name}: on lists element kinds from ${KINDS.join(', ')}`);
  }
}

/* Validates a definition; host allows a reserved namespace, invariant rules and rules with no check. */
function validate(def, host) {
  const problems = [];
  const bad = (message) => problems.push(kernel(message, 'definition-invalid'));
  if (!isObject(def)) throw new KernelError([kernel('An extension definition must be an object', 'definition-invalid')]);
  const ns = def.namespace;
  if (!isId(ns)) bad(`"${ns}" is not a namespace; use lowercase letters, digits and -, starting with a letter, at most 64 characters`);
  else if (host ? ns === 'kernel' : RESERVED.includes(ns)) bad(`Namespace ${ns} is reserved`);
  if (!parseVersion(def.version)) bad(`Version "${def.version}" of ${ns} is not major.minor.patch`);
  checkRequires(def.requires, bad);
  checkAnnotations(def.annotations, bad);
  if (def.block !== undefined) parser('block', def.block, bad);
  if (def.sidecar !== undefined) parser('sidecar', def.sidecar, bad);
  const seen = new Set();
  if (def.rules !== undefined) {
    if (!Array.isArray(def.rules)) bad('rules is a list');
    else def.rules.forEach((r, i) => checkRule(ns, r, i, host, seen, bad));
  }
  if (def.profiles !== undefined) {
    if (!isObject(def.profiles)) bad('profiles maps a name to { includes, severity, demote }');
    else for (const [name, p] of Object.entries(def.profiles)) checkProfile(name, p, bad);
  }
  if (Array.isArray(def.rules) && isObject(def.profiles || {})) {
    for (const r of def.rules) if (isObject(r) && typeof r.profile === 'string' && r.profile !== 'core' && !(def.profiles && r.profile in def.profiles)) bad(`Rule ${r.id} names profile ${r.profile}, which ${ns} does not define`);
  }
  if (problems.length) throw new KernelError(problems);
  // Own-namespace prefixes (arch.x, arch:design) are dropped, so names inside a definition are bare; other prefixes stay for the registry to report.
  const own = (name, sep) => (name.startsWith(ns + sep) ? name.slice(ns.length + 1) : name);
  const rules = (def.rules || []).map((r) => ({ ...r, id: own(r.id, '.') }));
  const profiles = Object.fromEntries(Object.entries(def.profiles || {}).map(([k, v]) => [own(k, ':'), v]));
  return freeze({ ...def, requires: def.requires || {}, annotations: def.annotations || {}, rules, profiles });
}

/* An extension definition, frozen; throws a KernelError naming each malformed part. */
const defineExtension = (def) => validate(def, false);
const defineHost = (def) => validate(def, true);

module.exports = { defineExtension, defineHost, RESERVED };
