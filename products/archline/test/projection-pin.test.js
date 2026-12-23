// Spec 005, US2: the full serialized view, node and edge order included, is pinned. Restructuring the projection
// must leave every hash unchanged. Regenerate with UPDATE_GOLDEN=1; spec 009 re-pinned it on Dyad's scenarios.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { engine, parse, fixture } from './support/dyad-engine.js';
import { dyadApi } from './support/new-api.js';
import { scenarios } from './support/scenarios.js';
import { scaled, benchDocument } from './support/scaled.js';

const PIN = new URL('./golden/projection-pin.json', import.meta.url);
// Timeline entry ids and times come from ports, so they are left out.
// The engine's own entry, so the pin can be checked against Dyad's engine with ARCHLINE_ENGINE.
const serialized = (doc) => {
  const v = engine.project(doc);
  return JSON.stringify({ ...v, timeline: v.timeline.map(({ id, at, ...entry }) => entry) });
};
const hash = (s) => createHash('sha256').update(s).digest('hex');

const bench = engine.createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
const docs = Object.fromEntries(Object.entries(scenarios(dyadApi(engine, parse), fixture)).filter(([, d]) => !d.failed));
for (const n of [10, 50]) {
  const draft = engine.importEventlineDsl(scaled(n), { parse, name: 'x' }).value;
  for (const t of ['monolith', 'microservices']) docs[`bench.${n}x.${t}`] = benchDocument(bench, draft, t);
}
const actual = Object.fromEntries(Object.entries(docs).map(([k, doc]) => [k, hash(serialized(doc))]));
if (process.env.UPDATE_GOLDEN) fs.writeFileSync(PIN, JSON.stringify(actual, null, 2) + '\n');
const pinned = JSON.parse(fs.readFileSync(PIN, 'utf8'));

test('projection pin covers every scenario and bench document', () => {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(pinned).sort());
});
for (const [name, h] of Object.entries(actual)) test(`projection pin: ${name}`, () => assert.equal(h, pinned[name]));
