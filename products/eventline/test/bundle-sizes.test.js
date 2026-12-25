'use strict';

/* specs/065-bundle-size-report: the size table, the over-limit message and the CLI's base commit handling. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { overLimit, table } = require('../scripts/bundle-sizes');

const ROWS = [
  { file: 'site/a.js', gzip: 120, limit: 200, base: 100 },
  { file: 'site/b.js', gzip: 200, limit: 200, base: 250 },
  { file: 'site/c.js', gzip: 201, limit: 200, base: null },
  { file: 'site/d.js', gzip: null, limit: 200, base: undefined },
  { file: 'site/e.js', gzip: 50, limit: 200, base: 50 },
];

test('the table has a row per bundle with its size, limit, signed change and status', () => {
  const lines = table(ROWS).split('\n');
  assert.equal(lines[0], '| Bundle | gzip bytes | Limit | Change | Status |');
  assert.deepEqual(lines.slice(2), [
    '| `site/a.js` | 120 | 200 | +20 | within |',
    '| `site/b.js` | 200 | 200 | -50 | within |',
    '| `site/c.js` | 201 | 200 | new | over |',
    '| `site/d.js` | - | 200 | n/a | missing |',
    '| `site/e.js` | 50 | 200 | 0 | within |',
  ]);
});

test('only a bundle over its limit or missing gives a message; exactly at the limit is within', () => {
  assert.deepEqual(overLimit(ROWS), [
    'site/c.js is 201 bytes gzip, over its limit of 200 in products/eventline/bundle-limits.json; crossing or raising a limit needs the owner\'s OK.',
    'site/d.js is missing; every bundle in products/eventline/bundle-limits.json must exist.',
  ]);
  assert.deepEqual(overLimit(ROWS.filter((r) => r.gzip !== null && r.gzip <= r.limit)), []);
});

/* A throwaway package in its own git repository, so the CLI tests do not depend on this repository's history. */
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-sizes-'));
  const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, encoding: 'utf8' });
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.mkdirSync(path.join(dir, 'site'));
  fs.copyFileSync(path.join(__dirname, '../scripts/bundle-sizes.js'), path.join(dir, 'scripts/bundle-sizes.js'));
  fs.writeFileSync(path.join(dir, 'bundle-limits.json'), JSON.stringify({ 'site/a.js': 1000, 'site/b.js': 1000 }));
  fs.writeFileSync(path.join(dir, 'site/a.js'), 'a'.repeat(50));
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'first');
  fs.writeFileSync(path.join(dir, 'site/b.js'), 'b'.repeat(50));
  git('add', '.');
  git('commit', '-qm', 'second');
  const first = git('rev-parse', 'HEAD~1').stdout.trim();
  const env = { ...process.env };
  delete env.GITHUB_STEP_SUMMARY;
  const run = (...args) => spawnSync(process.execPath, [path.join(dir, 'scripts/bundle-sizes.js'), ...args], { cwd: os.tmpdir(), env, encoding: 'utf8' });
  return { dir, first, run };
}

const changes = (stdout) => stdout.split('\n').filter((l) => l.startsWith('| `')).map((l) => l.split(' | ')[3]);

test('the CLI compares with a base commit, and reads n/a without one and new for a file the base lacks', (t) => {
  const { dir, first, run } = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [args, want] of [
    [['--base', 'HEAD'], ['0', '0']],
    [['--base', first], ['0', 'new']],
    [['--base', '0000000000000000000000000000000000000000'], ['n/a', 'n/a']],
    [['--base', 'f'.repeat(40)], ['n/a', 'n/a']],
    [[], ['n/a', 'n/a']],
  ]) {
    const r = run(...args);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(changes(r.stdout), want, args.join(' '));
  }
});

test('the CLI writes --out relative to the working directory, marked for the pull request comment', (t) => {
  const { dir, run } = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = `bundle-sizes-${process.pid}.md`;
  t.after(() => fs.rmSync(path.join(os.tmpdir(), out), { force: true }));
  assert.equal(run('--out', out).status, 0);
  const body = fs.readFileSync(path.join(os.tmpdir(), out), 'utf8');
  assert.ok(body.startsWith('<!-- bundle-sizes -->\n'), body);
  assert.ok(body.includes('| `site/a.js` |'));
});

test('the CLI prints the table, then fails with the message when a bundle is over its limit', (t) => {
  const { dir, run } = fixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'bundle-limits.json'), JSON.stringify({ 'site/a.js': 10, 'site/b.js': 1000 }));
  const r = run();
  assert.equal(r.status, 1);
  assert.match(r.stdout, /\| `site\/a\.js` \| \d+ \| 10 \| n\/a \| over \|/);
  assert.match(r.stderr, /site\/a\.js is \d+ bytes gzip, over its limit of 10 in products\/eventline\/bundle-limits\.json; crossing or raising a limit needs the owner's OK\./);
});

test('the CLI on this package reports every bundle within its limit, compared with HEAD, into the job summary', (t) => {
  const out = path.join(os.tmpdir(), `bundle-sizes-head-${process.pid}.md`);
  const summary = path.join(os.tmpdir(), `bundle-sizes-summary-${process.pid}.md`);
  t.after(() => { fs.rmSync(out, { force: true }); fs.rmSync(summary, { force: true }); });
  const env = { ...process.env, GITHUB_STEP_SUMMARY: summary };
  const r = spawnSync(process.execPath, [path.join(__dirname, '../scripts/bundle-sizes.js'), '--base', 'HEAD', '--out', out], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  // The bundles are committed, so compared with HEAD each is unchanged unless the working tree changed one.
  for (const file of ['site/eventline.js', 'site/diagrams.js', 'site/format.js']) assert.match(r.stdout, new RegExp(`\\| \`${file}\` \\| \\d+ \\| \\d+ \\| [-+]?\\d+ \\| within \\|`));
  assert.ok(fs.readFileSync(out, 'utf8').startsWith('<!-- bundle-sizes -->\n'));
  assert.ok(fs.readFileSync(summary, 'utf8').includes('| `site/eventline.js` |'), 'the table is appended to the job summary');
});
