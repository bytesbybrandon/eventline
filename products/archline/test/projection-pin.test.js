// Spec 005, US2: the full serialized view, node and edge order included, is pinned. Restructuring the projection
// must leave every hash unchanged. Regenerate with UPDATE_GOLDEN=1, as for behavior.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { scenarios } from './support/scenarios.js';
import { api, draftOf } from './support/new-api.js';
import { scaled, benchDocument } from './support/scaled.js';
import { createArchline } from '../src/features/archline.js';
import { project } from '../src/domain/projection.js';

const PIN = new URL('./golden/projection-pin.json', import.meta.url);
// Timeline event ids and times come from ports (a counter shared across the process), so they are left out.
const serialized = (doc) => {
  const v = project(doc);
  return JSON.stringify({ ...v, timeline: v.timeline.map(({ event: { id, at, ...event }, ...r }) => ({ event, ...r })) });
};
const hash = (s) => createHash('sha256').update(s).digest('hex');

const bench = createArchline({ clock: { now: () => 't' }, ids: { next: () => 'i' } });
const docs = { ...scenarios(api) };
for (const n of [10, 50]) {
  const draft = draftOf(scaled(n), 'x');
  for (const t of ['monolith', 'microservices']) docs[`bench.${n}x.${t}`] = benchDocument(bench, draft, t);
}
const actual = Object.fromEntries(Object.entries(docs).map(([k, doc]) => [k, hash(serialized(doc))]));
if (process.env.UPDATE_GOLDEN) fs.writeFileSync(PIN, JSON.stringify(actual, null, 2) + '\n');
const pinned = JSON.parse(fs.readFileSync(PIN, 'utf8'));

test('projection pin covers every scenario and bench document', () => {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(pinned).sort());
});
for (const [name, h] of Object.entries(actual)) test(`projection pin: ${name}`, () => assert.equal(h, pinned[name]));
