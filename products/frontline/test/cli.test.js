import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { here, golden, renamed } from './helpers.js';

const bin = path.join(here, '..', 'bin', 'frontline.mjs');
const cli = (args, cwd) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'frontline-'));
const fx = (name) => path.join(here, 'fixtures', name);

test('billing: exit 0, the report on stdout and the wireframe at --out', () => {
  const dir = tmp();
  const out = path.join(dir, 'billing.frontline.html');
  const r = cli([fx('billing.dsl'), '--out', out], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, golden('billing.txt').replace('wireframe: billing.frontline.html', `wireframe: ${out}`));
  assert.match(fs.readFileSync(out, 'utf8'), /^<!DOCTYPE html>/);
});

test('without --out the page is <basename>.frontline.html in the current directory', () => {
  const dir = tmp();
  const r = cli([fx('twitter-ui.dsl')], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(dir, 'twitter-ui.frontline.html')));
});

test('gaps do not fail the run: the renamed-code model exits 0', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'billing-front.dsl'), renamed());
  const r = cli(['billing-front.dsl', '--out', 'o.html'], dir);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /names AMOUNT_INVALID, which the model no longer has \(billing-front\.dsl:21\)/);
});

test('a model that does not parse exits 1 with its line and writes nothing', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'bad.dsl'), 'actor {\n');
  const r = cli(['bad.dsl', '--out', 'o.html'], dir);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^bad\.dsl:1: /);
  assert.ok(!fs.existsSync(path.join(dir, 'o.html')));
});

test('wrong arguments exit 1 with the usage line', () => {
  for (const args of [[], ['--out'], [fx('billing.dsl'), '--out'], [fx('billing.dsl'), '--x', 'y'], [fx('billing.dsl'), '--out', 'a', 'b']]) {
    const r = cli(args, tmp());
    assert.equal(r.status, 1, args.join(' '));
    assert.equal(r.stderr, 'usage: frontline <model.dsl> [--out <file.html>]\n');
  }
});

test('a file that cannot be read or written exits 74 naming it', () => {
  const dir = tmp();
  const missing = cli(['nope.dsl'], dir);
  assert.equal(missing.status, 74);
  assert.equal(missing.stderr, 'frontline: cannot read nope.dsl: ENOENT\n');
  const unwritable = cli([fx('billing.dsl'), '--out', path.join(dir, 'no', 'such', 'o.html')], dir);
  assert.equal(unwritable.status, 74);
  assert.match(unwritable.stderr, /^frontline: cannot write .*o\.html: ENOENT\n$/);
});
