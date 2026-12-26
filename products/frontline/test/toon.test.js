// Spec 073 SC-007: every TOON view frontline-axi prints reads as TOON: lists, tables and objects in TOON's shapes,
// every string quoted and escaped where TOON would misread it. The checker is eventline-axi's
// (products/eventline/test/toon-output.test.js), so the repository needs no TOON dependency.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { here } from './helpers.js';

const bin = path.join(here, '..', 'bin', 'frontline-axi.mjs');
const fixtures = path.join(here, 'fixtures');
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: fixtures, encoding: 'utf8' });

// A bare token TOON reads as itself: no delimiter, colon, quote, backslash, bracket, brace, edge space or leading -, unless a number.
const BARE_OK = (t) => /^-?\d+(\.\d+)?$/.test(t) || !/^\s|\s$|^-|[,:"\\[\]{}]/.test(t);
const QUOTED_OK = (t) => /^"(?:[^"\\]|\\[\\"nrt])*"$/.test(t);
const tokenOk = (t) => (t.startsWith('"') ? QUOTED_OK(t) : BARE_OK(t));

// Split a row on the commas outside quotes.
function cells(row) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < row.length; i++) {
    const c = row[i];
    if (q && c === '\\') { cur += c + row[++i]; continue; }
    if (c === '"') q = !q;
    if (c === ',' && !q) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  return [...out, cur];
}

const KEY = /^([A-Za-z_][\w.-]*)(?:\[(\d+)\](?:\{([^}]*)\})?)?:(?: (.*))?$/;

// The faults in one TOON text, as "line n: what"; an empty list means it reads as TOON.
function faults(text) {
  const found = [];
  const lines = text.split('\n');
  const keys = new Map(); // indent -> keys seen under the current parent
  const at = (n, what) => found.push(`line ${n + 1}: ${what}: ${lines[n]}`);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const indent = line.length - line.trimStart().length;
    const m = KEY.exec(line.trimStart());
    if (!m) { at(i, 'not a key, list item or row where one is expected'); continue; }
    for (const d of [...keys.keys()]) if (d > indent) keys.delete(d);
    const seen = keys.get(indent) || new Set();
    if (seen.has(m[1])) at(i, `repeated key ${m[1]}`);
    keys.set(indent, seen.add(m[1]));
    const [, , n, cols, value] = m;
    if (n === undefined) {
      if (value !== undefined && (value === '' || !tokenOk(value))) at(i, 'value TOON would misread');
      continue;
    }
    if (value !== undefined) { // key[N]: a,b
      const items = value === '' ? [] : cells(value);
      if (items.length !== Number(n)) at(i, `inline list of ${items.length}, header says ${n}`);
      if (!items.every((t) => t !== '' && tokenOk(t))) at(i, 'inline list item TOON would misread');
      continue;
    }
    const pad = ' '.repeat(indent + 2);
    for (let k = 0; k < Number(n); k++) {
      const j = ++i;
      const child = lines[j];
      if (child === undefined || !child.startsWith(pad) || child[pad.length] === ' ') { at(j - 1, `${k} of ${n} items`); break; }
      const body = child.slice(pad.length);
      if (cols !== undefined) { // a table row
        const cs = cells(body);
        if (cs.length !== cols.split(',').length) at(j, `${cs.length} cells for ${cols.split(',').length} columns`);
        if (!cs.every((t) => t === '' || tokenOk(t))) at(j, 'cell TOON would misread');
      } else if (!body.startsWith('- ') || !tokenOk(body.slice(2))) at(j, 'not a list item TOON reads');
    }
  }
  return found;
}

test('the checker refuses a fault', () => {
  assert.deepEqual(faults('counts:\n  actors: 2\n\nnext_step[1]:\n  - Run `x <file>` to look\n'), []);
  assert.equal(faults('t[1]{a,b}:\n  region: eu,1\n').length, 1, 'unquoted colon');
});

const MODELS = ['billing.dsl', 'billing-front.dsl', 'twitter-pure.dsl', 'twitter-ui.dsl', 'dup.dsl', 'accepted.dsl', 'flows.dsl'];

test('SC-007: every command\'s TOON output on every fixture reads as TOON', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'frontline-toon-')), 'w.html');
  const views = [[], ['rules'], ['--help'], ['help', 'draw']];
  for (const m of MODELS) views.push([m], ['screens', m], ['play', m], ['check', m], ['check', m, '--all'], ['draw', m, '-o', out]);
  for (const args of views) {
    const r = run(...args);
    assert.ok(r.status === 0 || (args[0] === 'check' && r.status === 1), `${args.join(' ')}: ${r.stderr}`);
    assert.deepEqual(faults(r.stdout), [], args.join(' '));
  }
  assert.deepEqual(faults(run('nosuch').stderr), []);
});
