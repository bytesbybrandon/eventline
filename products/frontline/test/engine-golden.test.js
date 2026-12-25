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
