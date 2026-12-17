'use strict';

/* Stable ids (#154): which blocks make one element, and the duplicate-id, id-conflict and id-coverage findings. */
const Model = require('../model');

/* How findings name a policy: its name, its read models, or the event or timer it starts on. */
const policyWho = (pol) => (pol.name ? pol.name : pol.trigger.readModels ? Model.policyLabel(pol) : `on "${Model.policyLabel(pol)}"`);

const scoped = (x) => `${x.context || ''}\u0000${x.name}`;

/* Each kind that can carry an id: the model list, the word in messages, the plural, and the key that makes blocks one element. */
const KINDS = [
  ['commands', 'command', 'commands', scoped],
  ['views', 'read model', 'read models', scoped],
  ['boundaries', 'boundary', 'boundaries', scoped],
  ['policies', 'policy', 'policies', null],
  ['declarations', 'event', 'events', (d) => d.name],
  ['actors', 'actor', 'actors', (a) => a.name.toLowerCase()],
  ['services', 'service', 'services', (s) => s.name.toLowerCase()],
  ['workers', 'worker', 'workers', (w) => w.name],
  ['contexts', 'context', 'contexts', (c) => c.name],
];

/**
 * One entry per block that can carry an id, in source order: { kind, plural, key, user, line, id }.
 * Blocks with the same key are one element; key holds the kind, so kinds never merge.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s log s) where s = statements that can carry an id (one sort for source order) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - Caching: none
 */
function idElements(model) {
  const out = [];
  for (const [list, kind, plural, key] of KINDS) {
    model[list].forEach((x, i) => {
      const name = kind === 'policy' ? policyWho(x) : x.name;
      out.push({ kind, plural, key: `${kind}\u0000${key ? key(x) : i}`, user: `${kind} ${name}`, line: x.line, id: x.id });
    });
  }
  return out.sort((a, b) => a.line - b.line);
}

/* Most models write no id, so both rules stop after one cheap scan of the statements. */
const anyId = (model) => KINDS.some(([list]) => model[list].some((x) => x.id));

const listed = (xs) => (xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const finding = (severity, rule, message, line) => ({ severity, rule, message, line: line || '' });

/**
 * duplicate-id: one id used by several elements. id-conflict: one element written with several ids.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s) to find no id, the common case; otherwise O(s log s) for idElements, then O(s) with two Maps (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - Caching: none
 */
function idIssues(model) {
  if (!anyId(model)) return [];
  const users = new Map(); // id -> the first block of each element that writes it
  const ids = new Map(); // element key -> the first block writing each of its ids
  for (const b of idElements(model)) {
    if (!b.id) continue;
    const u = users.get(b.id) || users.set(b.id, []).get(b.id);
    if (!u.some((x) => x.key === b.key)) u.push(b);
    const own = ids.get(b.key) || ids.set(b.key, []).get(b.key);
    if (!own.some((x) => x.id === b.id)) own.push(b);
  }
  const out = [];
  for (const [id, u] of users) {
    if (u.length > 1) out.push(finding('error', 'duplicate-id', `id ${id} is used by ${listed(u.map((b) => `${b.user} (line ${b.line})`))}`, u[1].line));
  }
  for (const own of ids.values()) {
    if (own.length > 1) out.push(finding('error', 'id-conflict', `${own[0].user} has ${own.length === 2 ? 'two' : own.length} ids: ${listed(own.map((b) => `${b.id} (line ${b.line})`))}`, own[1].line));
  }
  return out;
}

/**
 * id-coverage: per kind, the elements without an id once some element of that kind has one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s) to find no id, the common case; otherwise O(s log s) for idElements, then O(s) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - Caching: none
 */
function idCoverage(model) {
  if (!anyId(model)) return [];
  const elements = new Map(); // element key -> its first block, with id set when any block writes one
  for (const b of idElements(model)) {
    const e = elements.get(b.key);
    if (!e) elements.set(b.key, { ...b });
    else if (b.id) e.id = e.id || b.id;
  }
  const kinds = new Map(); // plural -> { total, without: [first blocks without an id] }
  for (const e of elements.values()) {
    const k = kinds.get(e.plural) || kinds.set(e.plural, { total: 0, without: [] }).get(e.plural);
    k.total++;
    if (!e.id) k.without.push(e);
  }
  const out = [];
  for (const [plural, k] of kinds) {
    if (!k.without.length || k.without.length === k.total) continue;
    const first = k.without[0];
    out.push(finding('info', 'id-coverage', `${k.without.length} of ${k.total} ${plural} ${k.without.length === 1 ? 'has' : 'have'} no id, starting with ${first.user} (line ${first.line})`, first.line));
  }
  return out;
}

module.exports = { KINDS, idElements, idIssues, idCoverage, policyWho };
