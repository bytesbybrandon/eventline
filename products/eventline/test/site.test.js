'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../lib/parser');
const { summarize } = require('../lib/summary');
const { render } = require('../lib/diagram');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const dsl = read('examples/twitter-pure.dsl');
const html = read('site/index.html');

test('the site ships the same example file it tells visitors to download', () => {
  assert.equal(read('site/twitter-pure.dsl'), dsl);
});

test('the CLI output shown on the page is what the CLI prints for that file', () => {
  const { counts } = summarize(parse(dsl));
  const shown = Object.fromEntries([...html.matchAll(/(\w+): <span data-sc-count="0 (\d+)">\d+<\/span>/g)].map((m) => [m[1], +m[2]]));
  assert.deepEqual(shown, counts);
});

test('the DSL listing on the page matches the file line for line', () => {
  const inner = [...html.matchAll(/<div class="blk"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => m[1]);
  const lines = inner.flatMap((b) => [...b.matchAll(/<span class="ln">([\s\S]*?)<\/span>(?=<span class="ln">|$)/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trimEnd()));
  const want = dsl.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
  assert.deepEqual(lines.filter((l) => l.trim()), want);
});

test('the event model board on the page is the one eventline derives today', () => {
  assert.equal(read('site/assets/eventmodel.svg'), render(parse(dsl), 'eventmodel', 'svg', 'dark'), 'run: node scripts/build-site.js');
});

test('the browser bundle the playground loads draws the same board as the library, so it is never stale', () => {
  const vm = require('node:vm');
  const lib = require('../lib');
  const sandbox = { window: {} };
  vm.runInNewContext(read('site/eventline.js'), sandbox);
  const b = sandbox.window.eventline;
  for (const name of ['rate-limiter', 'payment-webhook', 'billing', 'twitter-pure']) {
    const text = read(`examples/${name}.dsl`);
    assert.equal(JSON.stringify(b.parse(text)), JSON.stringify(lib.parse(text)), `${name}: run node scripts/build-site.js`);
    for (const profile of ['core', 'eventmodeling', 'slicerm']) assert.equal(JSON.stringify(b.check(b.parse(text), { profile })), JSON.stringify(lib.check(lib.parse(text), { profile })), `${name} (${profile}): run node scripts/build-site.js`);
    assert.equal(b.render(b.parse(text), 'eventmodel', 'svg', 'dark'), render(parse(text), 'eventmodel', 'svg', 'dark'), `${name}: run node scripts/build-site.js`);
    assert.equal(read(`site/examples/${name}.dsl`), text, `site/examples/${name}.dsl is stale: run node scripts/build-site.js`);
  }
  assert.equal(JSON.stringify(b.RULES), JSON.stringify(lib.RULES), 'RULES: run node scripts/build-site.js');
});

test('the browser bundle rejects readmodel from [...] with the library\'s hint (#180)', () => {
  const vm = require('node:vm');
  const sandbox = { window: {} };
  vm.runInNewContext(read('site/eventline.js'), sandbox);
  const text = 'readmodel from [ItemCount(listId)]\n  -> counter -> recount(listId)';
  const message = (p) => { try { p(text); } catch (err) { return err.message; } return null; };
  const expected = message(require('../lib').parse);
  assert.match(expected, /^"readmodel from \[\.\.\.\]" is not a statement/);
  assert.equal(message(sandbox.window.eventline.parse), expected, 'run node scripts/build-site.js');
});

test('the browser bundle carries no comments from lib/ and keeps every literal', () => {
  const bundle = read('site/eventline.js');
  assert.ok(bundle.startsWith('/* eventline, bundled from lib/ by scripts/build-site.js. Do not edit. */\n'), 'the build banner is the first line');
  assert.match(read('lib/diagram/system.js'), /System diagrams inferred from a model/);
  for (const comment of ['System diagrams inferred from a model', '# Performance & Risk Budget']) assert.ok(!bundle.includes(comment), `${comment}: run node scripts/build-site.js`);
  for (const literal of ["'https://bytesbybrandon.github.io/eventline/docs/rules/#'", 'xmlns="http://www.w3.org/2000/svg"', "'Write https://... or a path.'"]) assert.ok(bundle.includes(literal), literal);
});

test('the browser bundle holds the kernel id form and profile resolution (#160), and none of its registry, carrier or overlay code', () => {
  const bundle = fs.readFileSync(path.join(root, 'site/eventline.js'), 'utf8');
  assert.ok(bundle.includes('[a-z0-9-]{0,63}'), 'the id form is bundled');
  assert.ok(bundle.includes('Loaded profiles: '), 'the kernel\'s profile resolution is bundled');
  // terser renames functions, so the check looks for message texts, which survive minification.
  for (const s of ['require each other', 'is written twice', 'names no element', 'is not an annotation of', 'cannot read the overlay']) assert.ok(!bundle.includes(s), s);
  // check(model, { extensions }) reaches lib/rules/extensions.js, which the bundle replaces with a stub (#157).
  assert.ok(bundle.includes('Extensions are not loaded in the browser'), 'the extensions stub is bundled');
});

test('the browser bundle stays within the 66 kB gzip budget in PERFORMANCE-STANDARDS.md', () => {
  const gzip = require('node:zlib').gzipSync(fs.readFileSync(path.join(root, 'site/eventline.js'))).length;
  assert.ok(gzip <= 66000, `site/eventline.js is ${gzip} bytes gzip, over the 66 kB (66,000 bytes) budget in PERFORMANCE-STANDARDS.md`);
});

/* The probes of specs/053-dsl-formatter SC-006 and its Edge Cases: raw text the formatter keeps byte for byte. */
const FORMAT_PROBES = [
  'extension foo {  \n  a\n}\n',
  'event a { x } @acme.thing(\n  a\n  )\n',
  'event a { x } @acme.thing(  \n  a\n  )\n',
  'event a { x } @note(hello\n  world)\n',
  'event a { x } @note(hello   \n  world)\n',
  'event a { x } @ops(owner=a,\n slo=b\n c)\n',
  'user -> go(id)\n-[default]-> [x-done { id }]\nscenario "draft" {\n      Given a (draft\n}\n',
  'user -> go(\n',
];

test('the format bundle the app loads formats as lib/format.js does, with the parser from eventline.js, so it is never stale (#30)', () => {
  const vm = require('node:vm');
  const { format } = require('../lib/format');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(read('site/eventline.js'), sandbox);
  vm.runInContext(read('site/format.js'), sandbox);
  const b = sandbox.window.eventlineFormat;
  const texts = [...fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => read(`examples/${f}`)), ...FORMAT_PROBES];
  for (const text of texts) {
    const got = b.format(text);
    const want = format(text);
    assert.equal(got.text, want.text, `${JSON.stringify(text.slice(0, 40))}: run node scripts/build-site.js`);
    assert.equal(got.error && got.error.message, want.error && want.error.message);
  }
  assert.equal(typeof b.FormatError, 'function');
});

test('the format bundle holds the formatter alone, not a second parser, and stays within its 4,000-byte gzip budget (#30)', () => {
  const bundle = read('site/format.js');
  assert.ok(bundle.startsWith('/* eventline format, bundled from lib/format.js'), 'the build banner is the first line');
  assert.ok(!bundle.includes('Expected a statement') && !bundle.includes('Unclosed "/*"'), 'no parser or comment scanner text');
  const gzip = require('node:zlib').gzipSync(fs.readFileSync(path.join(root, 'site/format.js'))).length;
  assert.ok(gzip <= 4000, `site/format.js is ${gzip} bytes gzip, over its 4,000-byte budget in PERFORMANCE-STANDARDS.md`);
});

test('the site build stops before writing anything when terser is not installed', () => {
  const before = read('site/eventline.js');
  const run = require('node:child_process').spawnSync(process.execPath, ['-r', path.join(__dirname, 'fixtures', 'no-terser.js'), path.join(root, 'scripts', 'build-site.js')], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /terser/);
  assert.match(run.stderr, /npm ci/);
  assert.equal(read('site/eventline.js'), before);
});

test('every board node and edge carries the ids the page uses to trace lineage', () => {
  const svg = render(parse(dsl), 'eventmodel', 'svg', 'dark');
  const nodes = [...svg.matchAll(/<g class="nd" data-id="([^"]+)"/g)].map((m) => m[1]);
  const edges = [...svg.matchAll(/<g class="ed" data-from="([^"]+)" data-to="([^"]+)"/g)];
  assert.ok(nodes.length > 10 && edges.length > 10);
  for (const [, from, to] of edges) assert.ok(nodes.includes(from) && nodes.includes(to), `edge ${from} -> ${to} points at a node that is not drawn`);
});

test('block nodes on the board carry the source lines the parser found, so a click can find them in the editor', () => {
  const lines = dsl.split('\n');
  const svg = render(parse(dsl), 'eventmodel', 'svg', 'dark');
  const range = (id) => /data-lines="(\d+)-(\d+)"/.exec(svg.slice(svg.indexOf(`data-id="${id}"`), svg.indexOf('>', svg.indexOf(`data-id="${id}"`) + 40) + 60));
  for (const [id, head] of [['cmd:postTweet', 'user -> postTweet'], ['view:TweetDetails', 'readmodel TweetDetails'], ['pol:notification-worker', 'tweet-liked']]) {
    const m = range(id);
    assert.ok(m, `${id} has no data-lines`);
    assert.ok(lines[m[1] - 1].includes(head), `${id} starts at line ${m[1]}: ${lines[m[1] - 1]}`);
    assert.equal(lines[m[2]].trim() === '' || m[2] === lines.length, true, `${id} ends at line ${m[2]}, which is not the last line of its block`);
  }
});

test('the playground and app mount with fit-height zoom by default and keep Fit width/height available', () => {
  const html = read('site/index.html');
  const app = read('site/app/index.html');
  const playground = read('site/playground.js');
  for (const page of [html, app]) {
    assert.ok(page.includes('id="pg-zv" aria-live="polite">Fit height</output>'), 'zoom badge defaults to fit height');
    assert.ok(page.includes('id="pg-fit-width" aria-pressed="false">Fit width</button>'), 'fit width starts unpressed');
    assert.ok(page.includes('id="pg-fit-height" aria-pressed="true">Fit height</button>'), 'fit height starts pressed');
    assert.match(page, /<div class="pg__board is-fit-height" id="pg-board"/, 'board starts in fit-height class');
  }
  assert.match(playground, /const zoom = \{ mode: 'fit-height', scale: 1 \};/);
  assert.match(playground, /zoom\.mode = 'fit-width'/);
  assert.match(playground, /zoom\.mode = 'fit-height'/);
  assert.match(playground, /ev\.key === '9'/);
  assert.match(playground, /wheelState/);
  assert.match(playground, /deltaMode/);
  assert.match(playground, /document\.activeElement !== pgEl\.board/);
});
