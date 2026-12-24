'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pagesOf, serve, verdict } = require('../scripts/a11y.js');

const script = path.join(__dirname, '..', 'scripts', 'a11y.js');

// A temporary tree: the served folder pages/, a sibling pages2/ and a file beside them, which the server must not reach.
function tree() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-'));
  const files = {
    'pages/index.html': '<h1>home</h1>',
    'pages/docs/index.html': '<h1>docs</h1>',
    'pages/docs/guide.html': '<h1>guide</h1>',
    'pages/google0123abcd.html': 'google-site-verification',
    'pages/app.js': '',
    'pages/style.css': '',
    'pages/data.bin': '',
    'pages2/index.html': 'sibling',
    'secret.html': 'secret',
  };
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true });
    fs.writeFileSync(path.join(tmp, f), body);
  }
  return tmp;
}

test('a11y: every page but the Google verification file, as its served path, sorted', () => {
  const tmp = tree();
  try {
    assert.deepEqual(pagesOf(path.join(tmp, 'pages'), '/site/'), ['/site/', '/site/docs/', '/site/docs/guide.html']);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('a11y: the server serves the tree below the base, with content types, and nothing else', async () => {
  const tmp = tree();
  const server = http.createServer(serve(path.join(tmp, 'pages'), '/site/'));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const get = async (p) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${p}`);
    return [res.status, res.headers.get('content-type'), await res.text()];
  };
  try {
    assert.deepEqual(await get('/site/'), [200, 'text/html', '<h1>home</h1>']);
    assert.deepEqual(await get('/site/docs'), [200, 'text/html', '<h1>docs</h1>']);
    assert.deepEqual(await get('/site/docs/guide.html'), [200, 'text/html', '<h1>guide</h1>']);
    assert.equal((await get('/site/app.js'))[1], 'text/javascript');
    assert.equal((await get('/site/style.css'))[1], 'text/css');
    assert.equal((await get('/site/data.bin'))[1], 'application/octet-stream');
    assert.equal((await get('/index.html'))[0], 404, 'outside the base');
    assert.equal((await get('/site/missing.html'))[0], 404, 'missing');
    assert.equal((await get('/site/..%2Fsecret.html'))[0], 404, 'above the root');
    assert.equal((await get('/site/..%2Fpages2%2Findex.html'))[0], 404, 'a sibling folder whose name starts with the root\'s');
  } finally {
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('a11y: a page fails on a serious or critical violation unless every node of it is waived', () => {
  const node = (target) => ({ target: [target] });
  const search = { id: 'label-content-name-mismatch', impact: 'serious', help: 'Name', nodes: [node('button[data-open-modal=""]')] };
  const diagram = { id: 'label-content-name-mismatch', impact: 'serious', help: 'Name', nodes: [node('g[aria-label="Client"]')] };
  const minor = { id: 'region', impact: 'moderate', help: 'Landmarks', nodes: [node('div')] };
  const contrast = { id: 'color-contrast', impact: 'serious', help: 'Contrast', nodes: [1, 2, 3, 4, 5, 6].map((i) => node(`p:nth-child(${i})`)) };
  assert.deepEqual(verdict('/productline/', [search, minor]), {
    blocking: 0,
    lines: ['ok   /productline/', '  serious label-content-name-mismatch: Name (1)', '    waived button[data-open-modal=""]', '  moderate region: Landmarks (1)', '    div'],
  });
  assert.equal(verdict('/productline/archline/app/', [diagram]).blocking, 0, 'waived on the archline app');
  assert.equal(verdict('/productline/', [diagram]).blocking, 1, 'not waived elsewhere');
  const failed = verdict('/productline/', [contrast]);
  assert.equal(failed.blocking, 1);
  assert.equal(failed.lines[0], 'FAIL /productline/');
  assert.equal(failed.lines.length, 2 + 5, 'at most five nodes listed');
});

test('a11y: without a folder holding index.html it prints its usage and exits 2', () => {
  const tmp = tree();
  try {
    for (const args of [[], [path.join(tmp, 'pages2', 'missing')]]) {
      const run = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
      assert.equal(run.status, 2, args.join(' '));
      assert.match(run.stderr, /usage: node scripts\/a11y\.js <dir with index\.html>/);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
