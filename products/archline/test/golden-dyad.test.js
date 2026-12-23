// SC-002 (spec 009): archline's recording of spec Appendix C equals the scenarios field of Dyad's at e073b39, byte for byte.
// The recording is compared as JSON text, so key order counts; re-record the reference with scripts/record-reference.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { engine, parse, fixture } from './support/dyad-engine.js';
import { dyadApi } from './support/dyad-api.js';
import { scenarios } from './support/dyad-scenarios.js';
import { record } from './support/dyad-normalize.js';

const reference = JSON.parse(fs.readFileSync(new URL('./golden/dyad-e073b39.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n')).scenarios;
const recordOnce = () => record(engine, scenarios(dyadApi(engine, parse), fixture));
const text = (x) => JSON.stringify(x, null, 2);

test('the recording equals Dyad at e073b39 byte for byte', () => {
  const actual = recordOnce();
  assert.deepEqual(Object.keys(actual), Object.keys(reference), 'scenario set');
  for (const name of Object.keys(reference)) assert.equal(text(actual[name]), text(reference[name]), name);
  assert.equal(text(actual), text(reference));
});

test('recording twice gives identical recordings', () => {
  assert.equal(text(recordOnce()), text(recordOnce()));
});
