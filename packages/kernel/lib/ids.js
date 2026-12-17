'use strict';

/* Element kinds, element keys, and resolving the references extension text writes. */
const { ID, isId } = require('./id-form');
const { kindWord, kindPlural, article, count, list, nearest } = require('./words');
const { kernel } = require('./diagnostics');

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
