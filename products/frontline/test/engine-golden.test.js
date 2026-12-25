// Spec 073 SC-004: the report and wireframe of every fixture, recorded from the old bin/frontline.mjs before FR-005.
// These goldens have no update path on purpose: an engine change that moves a byte here is a regression.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { frontline } from '../src/index.js';
import { parse, check, here, fixture } from './helpers.js';

const FIVE = ['billing', 'billing-front', 'twitter-pure', 'twitter-ui', 'dup'];
const engine = (name) => fs.readFileSync(path.join(here, 'golden', 'engine', name), 'utf8');

for (const name of FIVE) {
  test(`SC-004: ${name}.dsl gives the recorded report and wireframe`, () => {
    const r = frontline(fixture(`${name}.dsl`), { parse, check, file: `${name}.dsl` });
    assert.equal(r.report, engine(`${name}.report.txt`));
    assert.equal(r.html, engine(`${name}.html`));
  });
}

test('FR-005: otherGaps gives each other gap as data, with its id and line and no citation', () => {
  const r = frontline(fixture('billing.dsl'), { parse, check, file: 'billing.dsl' });
  assert.deepEqual(r.otherGaps, [
    { id: 'typed-input', message: 'accountId is typed in by the person, since nothing on the screen supplies it', line: 19 },
    { id: 'actor-without-screen', message: 'Admin has no screen', line: 10 },
    { id: 'no-flow', message: 'The model has no flow, so the prototype has no path', line: null },
  ]);
});
