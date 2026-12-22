'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { layout } = require('../scripts/build-pages.js');
const pages = require('../pages.json');

test('the artifact puts the products page on top, eventline below site, and the docs under it', () => {
  assert.deepEqual(pages, { site: '/productline/', root: '/productline/eventline/' });
  assert.deepEqual(layout(pages), [
    ['pages', '.'],
    ['products/eventline/site', 'eventline'],
    ['docs-site/dist', 'eventline/docs'],
  ]);
});

test('the layout refuses a root that is not a folder below site', () => {
  for (const bad of [{ site: '/productline/', root: '/productline/' }, { site: '/productline/', root: '/eventline/' }, { site: '/productline/', root: '/productline/eventline' }]) {
    assert.throws(() => layout(bad), /root .* below site/, JSON.stringify(bad));
  }
});

test('the products page links only to eventline and names no other product', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'pages', 'index.html'), 'utf8');
  const hrefs = [...html.matchAll(/<a\s[^>]*href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('#'));
  assert.deepEqual(hrefs.filter((h) => !h.startsWith('https://')), ['eventline/']);
  for (const h of hrefs.filter((x) => x.startsWith('https://'))) assert.match(h, /^https:\/\/github\.com\/bytesbybrandon\/productline\/?$/);
  const products = [...html.matchAll(/<li(?:\s[^>]*)?>[\s\S]*?<\/li>/g)];
  assert.equal(products.length, 1);
  assert.match(products[0][0], /href="eventline\/"/);
});
