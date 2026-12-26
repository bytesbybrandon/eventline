'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { layout, copy } = require('../scripts/build-pages.js');
const pages = require('../pages.json');

test('the artifact puts the products page on top, eventline, archline, productline and frontline below site, and the docs under eventline', () => {
  assert.deepEqual(layout(pages), [
    ['pages', '.'],
    ['products/productline/app/src/icons/productline.svg', 'productline.svg'],
    ['products/eventline/site', 'eventline'],
    ['docs-site/dist', 'eventline/docs'],
    ['products/productline/app/dist', 'archline'],
    ['products/productline/app/dist-productline', 'app'],
    ['products/productline/app/dist-frontline', 'frontline'],
  ]);
});

test('the layout refuses a root, archline, productline or frontline that is not a folder below site', () => {
  const { site, root, archline, productline } = pages;
  for (const key of ['root', 'archline', 'productline', 'frontline']) {
    for (const bad of [site, '/elsewhere/', pages[key].slice(0, -1), undefined]) {
      const json = { ...pages, [key]: bad };
      assert.throws(() => layout(json), new RegExp(`${key} .* below site`), JSON.stringify(json));
    }
  }
  assert.throws(() => layout({ ...pages, archline: root }), /archline .* same folder/);
  assert.throws(() => layout({ ...pages, productline: root }), /json productline .* same folder as root or archline/);
  assert.throws(() => layout({ ...pages, productline: archline }), /json productline .* same folder as root or archline/);
  for (const other of [root, archline, productline]) {
    assert.throws(() => layout({ ...pages, frontline: other }), /json frontline .* same folder as root, archline or productline/);
  }
});

test('the products page links to eventline, archline and frontline and names no other product', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'pages', 'index.html'), 'utf8');
  const hrefs = [...html.matchAll(/<a\s[^>]*href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('#'));
  assert.deepEqual(hrefs.filter((h) => !h.startsWith('https://')), ['eventline/', 'archline/', 'frontline/']);
  for (const h of hrefs.filter((x) => x.startsWith('https://'))) assert.match(h, /^https:\/\/github\.com\/bytesbybrandon\/productline\/?$/);
  const products = [...html.matchAll(/<li(?:\s[^>]*)?>[\s\S]*?<\/li>/g)];
  assert.equal(products.length, 3);
  assert.match(products[0][0], /href="eventline\/"/);
  assert.match(products[1][0], /href="archline\/"/);
  assert.match(products[2][0], /href="frontline\/"/);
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

const script = path.join(__dirname, '..', 'scripts', 'build-pages.js');

const ICON = 'products/productline/app/src/icons/productline.svg';

// A repository tree with pages.json and one file in each source, so main runs without the real builds.
function tree(json = pages) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'build-pages-main-'));
  fs.writeFileSync(path.join(tmp, 'pages.json'), JSON.stringify(json));
  for (const src of ['pages', 'products/eventline/site', 'docs-site/dist', 'products/productline/app/dist', 'products/productline/app/dist-productline', 'products/productline/app/dist-frontline']) {
    fs.mkdirSync(path.join(tmp, src), { recursive: true });
    fs.writeFileSync(path.join(tmp, src, 'index.html'), src);
  }
  fs.mkdirSync(path.join(tmp, path.dirname(ICON)), { recursive: true });
  fs.writeFileSync(path.join(tmp, ICON), 'the icon');
  return tmp;
}

// Runs main in its own process on the tree, so its exit codes and messages are what the command line gives.
const run = (tmp, ...args) => spawnSync(process.execPath, ['-e', `require(${JSON.stringify(script)}).main(process.argv.slice(1), process.cwd())`, ...args], { cwd: tmp, encoding: 'utf8' });

test('main writes every source to its folder under <out> and says so', () => {
  const tmp = tree();
  try {
    const r = run(tmp, 'out');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, 'build-pages: wrote out\n');
    for (const [src, to] of [['pages', '.'], ['products/eventline/site', 'eventline'], ['docs-site/dist', 'eventline/docs'], ['products/productline/app/dist', 'archline'], ['products/productline/app/dist-productline', 'app'], ['products/productline/app/dist-frontline', 'frontline']]) {
      assert.equal(fs.readFileSync(path.join(tmp, 'out', to, 'index.html'), 'utf8'), src);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("the products page's icon is productline's own, copied from the app's one source file", () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'pages', 'index.html'), 'utf8');
  const [, icon] = /<link rel="icon" href="([^"]*)"/.exec(html);
  assert.equal(fs.existsSync(path.join(__dirname, '..', 'pages', icon)), false, 'pages/ keeps no second copy');
  const tmp = tree();
  try {
    fs.copyFileSync(path.join(__dirname, '..', ICON), path.join(tmp, ICON));
    const r = run(tmp, 'out');
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(fs.readFileSync(path.join(tmp, 'out', icon)), fs.readFileSync(path.join(__dirname, '..', ICON)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('main from the command line without <out> prints the usage and exits 2', () => {
  const r = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^usage: node scripts\/build-pages\.js <out>/);
});

test('main exits 1 with a message for a bad pages.json, an existing <out>, a missing build, two sources on one file and a failed copy', () => {
  const cases = [
    ['a bad pages.json', (tmp) => fs.writeFileSync(path.join(tmp, 'pages.json'), JSON.stringify({ ...pages, archline: pages.root })), 'out', /^build-pages: pages\.json archline .* same folder/],
    ['an existing <out>', (tmp) => fs.mkdirSync(path.join(tmp, 'out')), 'out', /^build-pages: out already exists/],
    ['a missing build', (tmp) => fs.rmSync(path.join(tmp, 'docs-site', 'dist'), { recursive: true }), 'out', /^build-pages: docs-site\/dist is missing/],
    ['two sources on one file', (tmp) => fs.cpSync(path.join(tmp, 'products', 'eventline', 'site'), path.join(tmp, 'pages', 'eventline'), { recursive: true }), 'out', /^build-pages: two sources write the same file/],
    ['a failed copy', () => {}, 'pages.json/out', /^build-pages: copy failed/],
  ];
  for (const [what, spoil, out, message] of cases) {
    const tmp = tree();
    try {
      spoil(tmp);
      const r = run(tmp, out);
      assert.equal(r.status, 1, what);
      assert.match(r.stderr, message, what);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});
