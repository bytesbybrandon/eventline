'use strict';

/* Every link inside the published site comes from the paths in pages.json, so moving the site is a one-line change.
 * `site` is where GitHub Pages serves the repository, `root` is where eventline is served below it, `archline` is where archline's app is,
 * and `productline` is where productline's app is.
 * The app's two builds read their paths from here too.
 * Fails on a literal copy of either path anywhere else in tracked code.
 * Full addresses (https://...github.io/productline/eventline/...) and folder paths (products/eventline/) are not root paths and pass.
 * Markdown and the archived records under archive/, specs/, bugs/ and .docs/ are prose, not links the site serves.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.join(__dirname, '..');
const { site, root, archline, productline } = require('../pages.json');
const SKIP = /^(pages\.json$|archive\/|specs\/|bugs\/|\.docs\/)|\.md$/;
// A path with no trailing slash also counts (an Astro base has none), and so does an escaped one in a RegExp literal.
const strayRe = (p) => new RegExp(`(?<![\\w.-]\\\\?)${p.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/\\\/$/, '')}(?=[/\\\\'"\`\\s)]|$)`, 'gm');
const STRAYS = [strayRe(site), strayRe(root), strayRe(archline), strayRe(productline)];

function strays(text) {
  const lines = new Set();
  for (const re of STRAYS) for (const m of text.matchAll(re)) lines.add(text.slice(0, m.index).split('\n').length);
  return [...lines].sort((a, b) => a - b);
}

test('the Pages paths are written only in pages.json', () => {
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
  assert.deepEqual(strays(`a = '${site}'\nhref="${site}x/"\nbase: '${site.slice(0, -1)}'\nhttps://bytesbybrandon.github.io${site}\n@productline/kernel`), [1, 2, 3]);
});

test('root, archline and productline are folders below site', () => {
  assert.ok(site.startsWith('/') && site.endsWith('/'), site);
  for (const p of [root, archline, productline]) assert.ok(p.startsWith(site) && p.length > site.length && p.endsWith('/'), p);
});
