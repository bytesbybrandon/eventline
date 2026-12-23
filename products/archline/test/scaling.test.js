// Spec 005: projection stays near-linear in model size (US1, FR-005), and only graph.js changes the graph (US3, FR-003).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { draftOf } from './support/archline.js';
import { scaled, benchDocument, editLoop } from './support/scaled.js';
import { createArchline } from '../src/features/archline.js';
import { project } from '../src/domain/projection.js';

// Array work of one call, as the spec's Baseline counts it: callbacks run by find, some, filter, every and findIndex,
// plus the array length for each includes and indexOf. Deterministic, so it can be asserted where timings cannot.
function arrayWork(f) {
  const P = Array.prototype;
  const saved = {};
  let work = 0;
  for (const name of ['find', 'some', 'filter', 'every', 'findIndex']) {
    saved[name] = P[name];
    P[name] = function (cb, thisArg) { return saved[name].call(this, function (...a) { work++; return cb.apply(thisArg, a); }); };
  }
  for (const name of ['includes', 'indexOf']) {
    saved[name] = P[name];
    P[name] = function (...a) { work += this.length; return saved[name].apply(this, a); };
  }
  try { f(); } finally { Object.assign(P, saved); }
  return work;
}

const app = createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
const drafts = { 10: draftOf(scaled(10), 'x'), 50: draftOf(scaled(50), 'x') };
for (const topology of ['monolith', 'microservices']) {
  // Spec 009 FR-016: the edit loop, a load set on one command through createArchline, then the view.
  // Dyad draws a read model whose events no command records as fed from every service's store, so event-sourced
  // microservices have edges quadratic in the model; B1's bus in phase 3 feeds it from the bus instead.
  const todo = topology === 'microservices' && 'phase 3: B1, the bus of event-sourced split topologies, makes the edges linear';
  test(`FR-005: array work of the edit loop grows at most 6 times from 10x to 50x (${topology})`, { todo }, () => {
    const [w10, w50] = [10, 50].map((n) => { const doc = benchDocument(app, drafts[n], topology); return arrayWork(() => editLoop(app, project, doc)); });
    assert.ok(w50 / w10 <= 6, `${w10} at 10x, ${w50} at 50x: ${(w50 / w10).toFixed(1)} times`);
  });
}

const domain = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/domain');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.js$/.test(e.name) ? [path.join(dir, e.name)] : []));
// Spec 009 extends it to groups, which Dyad's zones push to.
test('FR-003: only graph.js changes the nodes, edges and groups of a graph', () => {
  const writes = /\.(nodes|edges|groups)\s*=(?!=)|\.(nodes|edges|groups)\.(push|splice|pop|shift|unshift)\(/;
  const found = [];
  for (const f of walk(domain)) {
    if (path.basename(f) === 'graph.js' && path.dirname(f) === domain) continue;
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (writes.test(line)) found.push(`${path.relative(domain, f).split(path.sep).join('/')}:${i + 1}`); });
  }
  assert.deepEqual(found, []);
});
