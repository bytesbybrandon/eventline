// Spec 077 FR-004: the README's commands, checks and annotations are the CLI's and the engine's, so its text cannot drift from them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FRONT, RULES } from '../src/index.js';
import { here } from './helpers.js';

const root = path.join(here, '..');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const section = (name) => readme.split(`\n## ${name}\n`)[1].split('\n## ')[0];

test('the README lists exactly the commands frontline-axi help prints', () => {
  const help = execFileSync(process.execPath, [path.join(root, 'bin/frontline-axi.mjs'), 'help'], { encoding: 'utf8' });
  const printed = [...help.matchAll(/^  "?(frontline-axi[^",\n]*)/gm)].map((m) => m[1]);
  const listed = [...section('Commands').matchAll(/^\| `(frontline-axi[^`]*)`/gm)].map((m) => m[1]);
  // The README gives the two forms of the first usage a row each.
  assert.equal(printed[0], 'frontline-axi [<model>]');
  assert.deepEqual(listed, ['frontline-axi', 'frontline-axi <model>', ...printed.slice(1)]);
});

test('the README lists the five checks by their titles, in the report\'s order', () => {
  assert.deepEqual([...section('The coverage report').matchAll(/^\d\. (.+)\.$/gm)].map((m) => m[1]), RULES.map(([, title]) => title));
});

test('the README\'s annotation examples are ones the engine reads', () => {
  const rows = [...section('The front annotations').matchAll(/`@front\.(\w+)(?:\(([^`]*)\))?` \|$/gm)];
  assert.deepEqual(rows.map(([, name]) => name), Object.keys(FRONT.annotations));
  for (const [, name, raw = null] of rows) {
    const said = FRONT.annotations[name].parse(raw, { report: (r) => assert.fail(`${name}: ${r.message}`) });
    assert.ok(said, name);
  }
});
