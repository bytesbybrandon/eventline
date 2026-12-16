import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scenarios } from './support/scenarios.js';
import { normalize } from './support/normalize.js';
import { api, view } from './support/new-api.js';

const golden = JSON.parse(fs.readFileSync(new URL('./golden/behavior.json', import.meta.url), 'utf8'));
const actual = Object.fromEntries(Object.entries(scenarios(api)).map(([k, doc]) => [k, normalize(view(doc))]));

if (process.env.UPDATE_GOLDEN) fs.writeFileSync(new URL('./golden/behavior.json', import.meta.url), JSON.stringify(actual, null, 2) + '\n');

test('golden scenario set is complete', () => {
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(golden).sort());
});
for (const [name, state] of Object.entries(actual)) {
  test(`golden: ${name}`, () => assert.deepEqual(state, golden[name]));
}
