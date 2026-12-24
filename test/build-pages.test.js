'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { layout, copy } = require('../scripts/build-pages.js');
const pages = require('../pages.json');

test('the artifact puts the products page on top, eventline and archline below site, and the docs under eventline', () => {
  assert.deepEqual(layout(pages), [
    ['pages', '.'],
    ['products/eventline/site', 'eventline'],
    ['docs-site/dist', 'eventline/docs'],
    ['products/archline/app/dist', 'archline'],
  ]);
});

test('the layout refuses a root or archline that is not a folder below site', () => {
  const { site, root, archline } = pages;
  for (const key of ['root', 'archline']) {
    for (const bad of [site, '/elsewhere/', pages[key].slice(0, -1)]) {
      const json = { site, root, archline, [key]: bad };
      assert.throws(() => layout(json), new RegExp(`${key} .* below site`), JSON.stringify(json));
    }
  }
  assert.throws(() => layout({ site, root, archline: root }), /archline .* same folder/);
});

test('the products page links to eventline and archline and names no other product', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'pages', 'index.html'), 'utf8');
  const hrefs = [...html.matchAll(/<a\s[^>]*href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('#'));
  assert.deepEqual(hrefs.filter((h) => !h.startsWith('https://')), ['eventline/', 'archline/']);
  for (const h of hrefs.filter((x) => x.startsWith('https://'))) assert.match(h, /^https:\/\/github\.com\/bytesbybrandon\/productline\/?$/);
  const products = [...html.matchAll(/<li(?:\s[^>]*)?>[\s\S]*?<\/li>/g)];
  assert.equal(products.length, 2);
  assert.match(products[0][0], /href="eventline\/"/);
  assert.match(products[1][0], /href="archline\/"/);
});
test('the copy leaves out the .vite folder, so the Vite manifest stays in the build and out of the published tree (#232)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'build-pages-'));
  try {
    fs.mkdirSync(path.join(tmp, 'dist', '.vite'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'dist', 'index.html'), '');
    fs.writeFileSync(path.join(tmp, 'dist', '.vite', 'manifest.json'), '{}');
    copy([['dist', 'archline']], path.join(tmp, 'out'), tmp);
    assert.deepEqual(fs.readdirSync(path.join(tmp, 'out', 'archline')), ['index.html']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
