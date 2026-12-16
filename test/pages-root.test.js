'use strict';

/* Every link inside the published site comes from the Pages root in pages.json, so moving the site is a one-line change.
 * Fails on a literal root path such as '/eventline/' anywhere else in tracked code.
 * Full addresses (https://...github.io/eventline/...) and folder paths (products/eventline/) are not root paths and pass.
 * Markdown and the archived records under archive/, specs/, bugs/ and .docs/ are prose, not links the site serves.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.join(__dirname, '..');
const { root } = require('../pages.json');
const SKIP = /^(pages\.json$|archive\/|specs\/|bugs\/|\.docs\/)|\.md$/;
const escaped = root.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
// The root with no trailing slash also counts, as in base: '/eventline', and so does an escaped one in a RegExp literal.
const STRAY = new RegExp(`(?<![\\w.-]\\\\?)${escaped.replace(/\\\/$/, '')}(?=[/\\\\'"\`\\s)]|$)`, 'gm');

function strays(text) {
  return [...text.matchAll(STRAY)].map((m) => text.slice(0, m.index).split('\n').length);
}

test('the Pages root is written only in pages.json', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: repo, encoding: 'utf8' }).split('\n').filter((f) => f && !SKIP.test(f));
  const found = [];
  for (const f of files) {
    const full = path.join(repo, f);
    if (!fs.statSync(full, { throwIfNoEntry: false })?.isFile()) continue;
    const text = fs.readFileSync(full, 'utf8');
    if (text.includes('\0')) continue;
    for (const line of strays(text)) found.push(`${f}:${line}`);
  }
  assert.deepEqual(found, [], `write these from pages.json instead:\n${found.join('\n')}`);
});

test('the check catches root paths and lets full addresses and folder paths through', () => {
  assert.deepEqual(strays(`a = '${root}app/'\nb = "${root}"\nbase: '${root.slice(0, -1)}'\nhref=${root}docs/\n/${root.replace(/\//g, '\\/')}app/`), [1, 2, 3, 4, 5]);
  assert.deepEqual(strays(`https://bytesbybrandon.github.io${root}docs/\nproducts${root}lib\n/products${root.replace(/\//g, '\\/')}lib/`), []);
});
