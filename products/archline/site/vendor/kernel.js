/* @productline/kernel 0.1.2, bundled by scripts/build-site.js from the installed registry release. Do not edit. */
var defs = [
// index.js
function (module, exports, __r) {
'use strict';

/* The productline kernel: the contract extensions and hosts share.
 * It stays pure, with no file system, network or process access, so a product can bundle it for the browser.
 * test/purity.test.js runs it in a sandbox that has none of those.
 * The conformance suite (./conformance.js) and the example extension (./example.js) are separate entries.
 */
const ids = __r(1);
const { defineExtension } = __r(6);
const { createRegistry } = __r(8);
const { runCarrier } = __r(9);
const { buildOverlay, createView } = __r(11);
const { runRules } = __r(12);
const { TIERS, SEVERITIES, finding, acceptRule, canAccept, KernelError } = __r(5);
const { createSourceMap } = __r(13);
const { resolveProfiles } = __r(14);

module.exports = {
  ids: Object.freeze({ ID: ids.ID, isId: ids.isId, KINDS: ids.KINDS, elementKey: ids.elementKey, createIndex: ids.createIndex }),
  defineExtension,
  createRegistry,
  runCarrier,
  buildOverlay,
  createView,
  runRules,
  TIERS,
  SEVERITIES,
  finding,
  acceptRule,
  canAccept,
  KernelError,
  createSourceMap,
  resolveProfiles,
};

},
// lib/ids.js
function (module, exports, __r) {
'use strict';

/* Element kinds, element keys, and resolving the references extension text writes. */
const { ID, isId } = __r(2);
const { kindWord, kindPlural, article, count, list, nearest } = __r(3);
const { kernel } = __r(5);

const KINDS = Object.freeze(['command', 'view', 'policy', 'boundary', 'event', 'context', 'actor', 'service', 'worker']);

/* <kind>:#<id> with an id, else <kind>:<name>; the # keeps the two forms apart. Not a diagram box id. */
const elementKey = (el) => (el.id ? `${el.kind}:#${el.id}` : `${el.kind}:${el.name}`);

const where = (el) => (el.context ? `in ${el.context} (line ${el.line})` : `on line ${el.line}`);

/* "in Billing (line 5) and Social (line 30)" when every match is in a context, else each item says where it is. */
const sameKind = (xs) => (xs.every((x) => x.context) ? `in ${list(xs.map((x) => `${x.context} (line ${x.line})`))}` : list(xs.map(where)));

function ambiguous(text, matches) {
  const kinds = new Set(matches.map((m) => m.kind));
  const sorted = [...matches].sort((a, b) => a.line - b.line);
  const message = kinds.size === 1
    ? `${text} names ${count(sorted.length)} ${kindPlural(sorted[0].kind)}, ${sameKind(sorted)}; use an id`
    : `${text} names ${count(sorted.length)} elements, ${list(sorted.map((m) => `${article(kindWord(m.kind))} ${where(m)}`))}; use an id`;
  return { finding: kernel(message, 'reference-ambiguous') };
}

function push(map, k, el) {
  const xs = map.get(k);
  if (xs) xs.push(el);
  else map.set(k, [el]);
}

/**
 * An index over the host's elements, one entry per element: { kind, name, id?, context?, line }.
 * resolve and keyOf are O(1) on a hit; a miss scans the names of the allowed kinds once for a suggestion.
 */
function createIndex(elements) {
  const byId = new Map();
  const byName = new Map();
  for (const el of elements) {
    if (el.id) push(byId, el.id, el);
    push(byName, el.name, el);
  }
  const allowed = (kinds) => (el) => !kinds || kinds.includes(el.kind);

  function resolve(text, kinds) {
    const t = String(text).trim();
    const isRef = t.startsWith('#');
    const key = isRef ? t.slice(1) : t;
    const matches = ((isRef ? byId : byName).get(key) || []).filter(allowed(kinds));
    if (matches.length === 1) return { key: elementKey(matches[0]) };
    if (matches.length > 1) return ambiguous(t, matches);
    const pool = elements.filter(allowed(kinds));
    const near = isRef ? nearest(key, pool.filter((el) => el.id).map((el) => el.id)) : nearest(key, pool.map((el) => el.name));
    const hint = near === undefined ? '' : `; did you mean ${isRef ? '#' : ''}${near}?`;
    return { finding: kernel(`${t} names no element${hint}`, 'reference-broken') };
  }

  /* The key of an element a fact is written on directly; an element with no id that shares its kind and name is ambiguous. */
  function keyOf(el) {
    if (el.id) return { key: elementKey(el) };
    const same = (byName.get(el.name) || []).filter((x) => x.kind === el.kind);
    return same.length > 1 ? ambiguous(el.name, same) : { key: elementKey(el) };
  }

  return { resolve, keyOf };
}

module.exports = { ID, isId, KINDS, elementKey, createIndex };

},
// lib/id-form.js
function (module, exports, __r) {
'use strict';

/* The id form shared by eventline's @id and every namespace: lowercase letters, digits and -, starting with a letter, at most 64 characters.
 * It requires nothing, so eventline's browser bundle can reach it without the rest of the kernel.
 */
const ID = /^[a-z][a-z0-9-]{0,63}$/;
const isId = (s) => typeof s === 'string' && ID.test(s);

module.exports = { ID, isId };

},
// lib/words.js
function (module, exports, __r) {
'use strict';

/* Wording helpers for the kernel's messages. */
const { distance, nearest } = __r(4);

const KIND_WORDS = {
  command: ['command', 'commands'],
  view: ['read model', 'read models'],
  policy: ['policy', 'policies'],
  boundary: ['boundary', 'boundaries'],
  event: ['event', 'events'],
  context: ['context', 'contexts'],
  actor: ['actor', 'actors'],
  service: ['service', 'services'],
  worker: ['worker', 'workers'],
};
const COUNTS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

const kindWord = (kind) => KIND_WORDS[kind][0];
const kindPlural = (kind) => KIND_WORDS[kind][1];
const article = (word) => `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
const count = (n) => COUNTS[n] || String(n);
/* "a", "a and b", "a, b and c". */
const list = (xs, last = 'and') => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${last} ${xs[xs.length - 1]}`);

module.exports = { KIND_WORDS, kindWord, kindPlural, article, count, list, distance, nearest };

},
// lib/nearest.js
function (module, exports, __r) {
'use strict';

/* Edit distance and the nearest candidate: the suggestion behind every "did you mean". Requires nothing, so a bundle can take it alone. */
/* Levenshtein distance, giving up once every cell of a row is over max. */
function distance(a, b, max) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (row[j] < low) low = row[j];
    }
    if (low > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/* The closest candidate within distance 2, ties to the first given; undefined when none. */
function nearest(text, candidates) {
  let best;
  let bestD = 3;
  for (const c of candidates) {
    if (c === text || Math.abs(c.length - text.length) >= bestD) continue; // the distance is at least the difference in length
    const d = distance(text, c, bestD - 1);
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

module.exports = { distance, nearest };

},
// lib/diagnostics.js
function (module, exports, __r) {
'use strict';

/* The finding shape, tiers, the kernel's own messages, and @accept rule text. */
const TIERS = Object.freeze(['invariant', 'core', 'extension']);
const SEVERITIES = Object.freeze(['error', 'warn', 'info']);

class KernelError extends Error {
  constructor(findings) {
    super(findings.map((f) => f.message).join('\n'));
    this.name = 'KernelError';
    this.findings = findings;
  }
}

const OPTIONAL = ['line', 'endLine', 'subject', 'source', 'category'];

/* A finding with its required fields checked; optional fields are copied only when given. */
function finding(fields) {
  const missing = ['severity', 'rule', 'namespace', 'tier', 'message'].filter((k) => typeof fields[k] !== 'string' || !fields[k]);
  if (missing.length) throw new KernelError([kernel(`A finding needs ${missing.join(', ')}`, 'finding-shape')]);
  if (!TIERS.includes(fields.tier)) throw new KernelError([kernel(`Unknown tier "${fields.tier}"; use ${TIERS.join(', ')}`, 'finding-shape')]);
  if (!SEVERITIES.includes(fields.severity)) throw new KernelError([kernel(`Unknown severity "${fields.severity}"; use ${SEVERITIES.join(', ')}`, 'finding-shape')]);
  const out = { severity: fields.severity, rule: fields.rule, namespace: fields.namespace, tier: fields.tier, message: fields.message };
  for (const k of OPTIONAL) if (fields[k] !== undefined) out[k] = fields[k];
  return out;
}

/* One of the kernel's own findings: namespace kernel, tier invariant, severity error. */
const kernel = (message, rule, extra = {}) => ({ severity: 'error', rule, namespace: 'kernel', tier: 'invariant', message, ...extra });

const RULE_TEXT = /^(?:([a-z][a-z0-9-]{0,63})\.)?([a-z][a-z0-9-]*)$/;

/* @accept rule text: "rule" and "eventline.rule" mean eventline; "ns.rule" names a namespace. */
function acceptRule(text) {
  const m = typeof text === 'string' && RULE_TEXT.exec(text.trim());
  return m ? { namespace: m[1] || 'eventline', rule: m[2] } : null;
}

const canAccept = (f) => f.tier !== 'invariant';

module.exports = { TIERS, SEVERITIES, KernelError, finding, kernel, acceptRule, canAccept };

},
// lib/extension.js
function (module, exports, __r) {
'use strict';

/* defineExtension and the host definition: validate the shape, return it frozen. */
const { isId } = __r(2);
const { KINDS } = __r(1);
const { KernelError, kernel, TIERS, SEVERITIES } = __r(5);
const { parseVersion, parseRange } = __r(7);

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

},
// lib/version.js
function (module, exports, __r) {
'use strict';

/* Versions and the ranges the kernel reads: exact, ^ and ~, with npm's meaning. No dependency, by design. */
const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
const RANGE = /^([~^]?)(\d+)(?:\.(\d+)(?:\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?)?)?$/;

/* { nums: [major, minor, patch], pre: [identifiers] }, or null. */
function parseVersion(text) {
  const m = typeof text === 'string' && VERSION.exec(text);
  return m ? { nums: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split('.') : [] } : null;
}

function compareIds(a, b) {
  const na = /^\d+$/.test(a);
  const nb = /^\d+$/.test(b);
  if (na && nb) return Math.sign(+a - +b);
  if (na !== nb) return na ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/* Semver precedence. */
function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a.nums[i] !== b.nums[i]) return Math.sign(a.nums[i] - b.nums[i]);
  if (!a.pre.length || !b.pre.length) return Math.sign(b.pre.length - a.pre.length);
  for (let i = 0; i < Math.min(a.pre.length, b.pre.length); i++) {
    const c = compareIds(a.pre[i], b.pre[i]);
    if (c) return c;
  }
  return Math.sign(a.pre.length - b.pre.length);
}

/* { low, high } with high exclusive (null for an exact version), or null for text the kernel cannot read. */
function parseRange(text) {
  const m = typeof text === 'string' && RANGE.exec(text.trim());
  if (!m) return null;
  const [, op, major, minor, patch, pre] = m;
  if (!op && (minor === undefined || patch === undefined)) return null;
  if (pre && patch === undefined) return null;
  const nums = [+major, minor === undefined ? 0 : +minor, patch === undefined ? 0 : +patch];
  const low = { nums, pre: pre ? pre.split('.') : [] };
  if (!op) return { low, high: null };
  const parts = patch !== undefined ? 3 : minor !== undefined ? 2 : 1;
  let at; // the index that is bumped for the exclusive upper bound
  if (op === '~') at = parts === 1 ? 0 : 1;
  else at = nums[0] > 0 || parts === 1 ? 0 : nums[1] > 0 || parts === 2 ? 1 : 2;
  const high = nums.map((n, i) => (i < at ? n : i === at ? n + 1 : 0));
  return { low, high: { nums: high, pre: [] } };
}

/* npm's meaning: a pre-release version matches only when the range's lower bound is a pre-release of the same major.minor.patch. */
function satisfies(version, range) {
  const v = typeof version === 'string' ? parseVersion(version) : version;
  const r = typeof range === 'string' ? parseRange(range) : range;
  if (!v || !r) return false;
  if (v.pre.length && !(r.low.pre.length && v.nums.every((n, i) => n === r.low.nums[i]))) return false;
  if (!r.high) return compare(v, r.low) === 0;
  return compare(v, r.low) >= 0 && compare(v, r.high) < 0;
}

module.exports = { parseVersion, parseRange, satisfies, compare };

},
// lib/registry.js
function (module, exports, __r) {
'use strict';

/* createRegistry: one check of a whole extension set, then a load order over requires. */
const { defineExtension, defineHost } = __r(6);
const { KernelError, kernel } = __r(5);
const { parseVersion, satisfies } = __r(7);
const { list } = __r(3);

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

},
// lib/carrier.js
function (module, exports, __r) {
'use strict';

/* runCarrier: one parser of one loaded extension, with its ctx, giving entries with sources in the file's own numbering. */
const { KernelError, kernel, finding } = __r(5);
const { readonly } = __r(10);
const { kindWord, article, list, nearest } = __r(3);

const CARRIERS = ['annotation', 'block', 'sidecar'];

/**
 * input: { name, raw, element, kind } for an annotation, the text for a block or a sidecar.
 * at: { model, index, file, line }, line being the file line where the text starts.
 */
function runCarrier(registry, namespace, carrier, input, { model, index, file, line = 1 } = {}) {
  const ext = registry.get(namespace);
  if (!ext) throw new KernelError([kernel(`Extension ${namespace} is not loaded`, 'namespace-unknown')]);
  if (!CARRIERS.includes(carrier)) throw new KernelError([kernel(`Unknown carrier "${carrier}"; use ${CARRIERS.join(', ')}`, 'carrier-unsupported')]);
  const findings = [];
  // rel counts from 1 within the parsed text.
  const source = (rel = 1, relEnd = rel) => ({ file, line: line + rel - 1, endLine: line + relEnd - 1 });
  const ctx = Object.freeze({
    model: readonly(model),
    file,
    line,
    ref(text, kinds, rel) {
      const r = index.resolve(text, kinds);
      if (r.key) return r.key;
      findings.push({ ...r.finding, source: source(rel) });
      return null;
    },
    report({ message, line: rel, endLine: relEnd }) {
      findings.push(finding({ severity: 'error', rule: 'parse', namespace, tier: 'invariant', message, source: source(rel, relEnd || rel) }));
    },
  });

  if (carrier === 'annotation') {
    const { name, raw, element, kind } = input;
    const decl = ext.annotations[name];
    if (!decl) {
      const near = nearest(name, Object.keys(ext.annotations));
      findings.push(kernel(`@${namespace}.${name} is not an annotation of ${namespace}${near ? `; did you mean @${namespace}.${near}?` : ''}`, 'annotation-unknown', { source: source() }));
      return { entries: [], findings };
    }
    if (decl.on && !decl.on.includes(kind)) {
      findings.push(kernel(`@${namespace}.${name} goes on ${list(decl.on.map((k) => article(kindWord(k))), 'or')}, not on ${article(kindWord(kind))}`, 'annotation-kind', { source: source() }));
      return { entries: [], findings };
    }
    const value = decl.parse(raw, ctx);
    return { entries: value === undefined ? [] : [{ element, name, value, source: source() }], findings };
  }

  const decl = ext[carrier];
  if (!decl) throw new KernelError([kernel(`Extension ${namespace} has no ${carrier} parser`, 'carrier-unsupported')]);
  const out = decl.parse(input, ctx);
  if (!Array.isArray(out)) throw new KernelError([kernel(`The ${carrier} parser of ${namespace} must return a list`, 'carrier-unsupported')]);
  const entries = [];
  for (const e of out) {
    if (e === null || typeof e !== 'object') continue;
    if ('element' in e && !e.element) continue; // a reference that did not resolve, already reported
    const { line: rel, endLine: relEnd, ...rest } = e;
    entries.push({ ...rest, source: source(rel, relEnd || rel) });
  }
  return { entries, findings };
}

module.exports = { runCarrier };

},
// lib/readonly.js
function (module, exports, __r) {
'use strict';

/* A read-only view of a host's object: writes throw, reads wrap nested values. The host's own object is never frozen.
 * Map and Set methods need their own receiver, so they are bound to the target, with mutators refused and read values wrapped.
 */
const cache = new WeakMap();

const refuse = () => {
  throw new TypeError('The model and overlays are read only');
};
const MUTATORS = new Set(['set', 'add', 'delete', 'clear']);
const COLLECTION = /^\[object (Map|Set)\]$/;

function* wrapped(iterator) {
  for (const x of iterator) yield readonly(x);
}

/* A Map or Set member: mutators throw; reads and iteration go to the target and come back read only. */
function collection(target, key) {
  if (key === 'size') return target.size;
  const value = target[key];
  if (typeof value !== 'function') return readonly(value);
  if (MUTATORS.has(key)) return refuse;
  if (key === 'forEach') return (fn, self) => target.forEach((v, k) => fn.call(self, readonly(v), readonly(k), readonly(target)));
  return (...args) => {
    const out = value.apply(target, args);
    return out && typeof out.next === 'function' ? wrapped(out) : readonly(out);
  };
}

const TRAPS = {
  get(target, key, receiver) {
    // By tag, not instanceof: a Map from another realm (the conformance sandbox) is still a Map.
    if (COLLECTION.test(Object.prototype.toString.call(target))) return collection(target, key);
    const value = Reflect.get(target, key, receiver);
    if (value === null || typeof value !== 'object') return value;
    const d = Object.getOwnPropertyDescriptor(target, key);
    // A Proxy must return a frozen property's own value, and that value cannot be reassigned anyway.
    return d && !d.configurable && !d.writable ? value : readonly(value);
  },
  set: refuse,
  defineProperty: refuse,
  deleteProperty: refuse,
  setPrototypeOf: refuse,
};

function readonly(value) {
  if (value === null || typeof value !== 'object') return value;
  let p = cache.get(value);
  if (!p) cache.set(value, (p = new Proxy(value, TRAPS)));
  return p;
}

module.exports = { readonly };

},
// lib/overlay.js
function (module, exports, __r) {
'use strict';

/* buildOverlay merges a namespace's entries; createView gives a rule the overlays it may read. */
const { KernelError, kernel } = __r(5);
const { readonly } = __r(10);

const at = (s) => `${s.file}:${s.line}`;

/* entries in carrier order: inline, then blocks, then sidecars. Element facts go to elements, their sources to sources; the rest are statements. */
function buildOverlay(namespace, entries) {
  const elements = {};
  const sources = {};
  const statements = [];
  const findings = [];
  for (const e of entries) {
    if (!('element' in e)) { statements.push(e); continue; }
    const facts = elements[e.element] || (elements[e.element] = {});
    const where = sources[e.element] || (sources[e.element] = {});
    if (e.name in facts) {
      findings.push(kernel(`${e.name} on ${e.element} is written twice, at ${at(where[e.name])} and ${at(e.source)}`, 'fact-twice', { source: e.source }));
      continue;
    }
    facts[e.name] = e.value;
    where[e.name] = e.source;
  }
  return { overlay: { namespace, elements, statements }, sources, findings };
}

const empty = (namespace) => ({ namespace, elements: {}, statements: [] });

/* A rule's view: the model and the overlays of its own and required namespaces, read only. */
function createView(registry, namespace, { model, overlays = {} } = {}) {
  const may = registry.readable(namespace);
  return Object.freeze({
    namespace,
    model: readonly(model),
    overlay(ns) {
      if (!may.includes(ns)) throw new KernelError([kernel(`Extension ${namespace} cannot read the overlay of ${ns}; it does not require ${ns}`, 'overlay-denied')]);
      return readonly(overlays[ns] || empty(ns));
    },
  });
}

module.exports = { buildOverlay, createView };

},
// lib/rules.js
function (module, exports, __r) {
'use strict';

/* runRules: every rule with a check, each on its own namespace's view. */
const { KernelError, kernel, finding } = __r(5);
const { createView } = __r(11);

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

},
// lib/source-map.js
function (module, exports, __r) {
'use strict';

/* Maps lines of a carrier (the joined model text, or a sidecar) back to the file they came from. */
function createSourceMap() {
  const ranges = new Map(); // origin -> ranges sorted by line

  function add(origin, { line, count, file, fileLine = 1 }) {
    const rs = ranges.get(origin) || ranges.set(origin, []).get(origin);
    rs.push({ line, count, file, fileLine });
    rs.sort((a, b) => a.line - b.line);
  }

  function find(origin, line) {
    const rs = ranges.get(origin) || [];
    let lo = 0;
    let hi = rs.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const r = rs[mid];
      if (line < r.line) hi = mid - 1;
      else if (line >= r.line + r.count) lo = mid + 1;
      else return r;
    }
    return null;
  }

  /* { file, line, endLine } in the file's own numbering, or null when no range holds line. */
  function locate(origin, line, endLine = line) {
    const r = find(origin, line);
    if (!r) return null;
    const end = Math.min(endLine, r.line + r.count - 1); // a range never spans two files
    return { file: r.file, line: r.fileLine + line - r.line, endLine: r.fileLine + end - r.line };
  }

  return { add, locate };
}

module.exports = { createSourceMap };

},
// lib/profiles.js
function (module, exports, __r) {
'use strict';

/* resolveProfiles: which rules run under a list of profiles, and at what severity. The only place profiles are composed. */
const { KernelError, kernel } = __r(5);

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

}
];
var cache = [];
function __r(i) {
  if (cache[i]) return cache[i].exports;
  var m = cache[i] = { exports: {} };
  defs[i].call(m.exports, m, m.exports, __r);
  return m.exports;
}
export default __r(0);
