'use strict';

/* The repository was renamed from eventline to productline, and eventline moved from the Pages root to a folder below it.
 * Fails on the old Pages address, the old repository name or the old bare root path in any current tracked file.
 * The dated records under archive/, specs/, bugs/, .docs/, products/eventline/docs/superpowers/ and each product's specs/ stay as written,
 * and so do vendored release files (a product's site/vendor/), which are pinned byte for byte.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.join(__dirname, '..');
const SKIP = /^(archive\/|specs\/|bugs\/|\.docs\/|products\/eventline\/docs\/superpowers\/|products\/[^/]+\/specs\/|products\/[^/]+\/site\/vendor\/)/;
const OLD = 'eventline';
const { root } = require('../pages.json');
// Built from parts so this file does not match itself.
const PATTERNS = [
  // A slash may be escaped, as in a RegExp literal.
  new RegExp(`github\\.io\\\\?/${OLD}\\b`, 'g'),
  new RegExp(`bytesbybrandon\\\\?/${OLD}\\b`, 'g'),
  new RegExp(`(?<![\\w.\\\\-])\\\\?/${OLD}\\\\?/`, 'g'),
];

function hits(text) {
  const lines = [];
  for (const re of PATTERNS) for (const m of text.matchAll(re)) lines.push(text.slice(0, m.index).split('\n').length);
  return lines.sort((a, b) => a - b);
}

test('no current file names the old address or repository', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8' }).split('\n').filter((f) => f && !SKIP.test(f));
  const found = [];
  for (const f of files) {
    const full = path.join(repo, f);
    if (!fs.statSync(full, { throwIfNoEntry: false })?.isFile()) continue;
    const text = fs.readFileSync(full, 'utf8');
    if (text.includes('\0')) continue;
    for (const line of hits(text)) found.push(`${f}:${line}`);
  }
  assert.deepEqual(found, [], `use the productline address and repository instead:\n${found.join('\n')}`);
});

test('the check catches old addresses and lets the new ones and folder paths through', () => {
  const host = 'https://bytesbybrandon.github.io';
  assert.deepEqual(hits(`${host}/${OLD}/\ngithub.com/bytesbybrandon/${OLD}.git\nserve it under /${OLD}/docs/\nhref="/${OLD}/#play=x"\n/bytesbybrandon\\/${OLD}\\/edit/`), [1, 2, 3, 4, 5]);
  assert.deepEqual(hits(`${host}${root}\ngithub.com/bytesbybrandon/productline\nproducts/${OLD}/lib\n@productline/kernel\n./products/${OLD}/docs/\n/products\\/${OLD}\\/lib/`), []);
});
