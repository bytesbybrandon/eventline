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
/* The rule fields site/eventline.js leaves out (#213). */
const TEXT = ['why', 'fix', 'example'];
const withoutText = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !TEXT.includes(k)));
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
    assert.equal(b.render(b.parse(text), 'eventmodel', 'svg', 'dark'), render(parse(text), 'eventmodel', 'svg', 'dark'), `${name}: run node scripts/build-site.js`);
    assert.equal(read(`site/examples/${name}.dsl`), text, `site/examples/${name}.dsl is stale: run node scripts/build-site.js`);
  }
  // check() reads no rule text, so it equals lib's for every example in every profile though the bundle has none (#213).
  for (const name of fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl'))) {
    const text = read(`examples/${name}`);
    for (const profile of ['core', 'workshop', 'eventmodeling', 'slicerm']) assert.equal(JSON.stringify(b.check(b.parse(text), { profile })), JSON.stringify(lib.check(lib.parse(text), { profile })), `${name} (${profile}): run node scripts/build-site.js`);
  }
  // RULES in the browser is lib's without the rule text, rule order and key order kept (#213).
  assert.equal(JSON.stringify(b.RULES), JSON.stringify(lib.RULES.map(withoutText)), 'RULES: run node scripts/build-site.js');
  for (const r of b.RULES) for (const k of TEXT) assert.ok(!(k in r), `${r.id} carries ${k} in site/eventline.js: run node scripts/build-site.js`);
});

test('the browser bundle holds none of the rules\' why, fix or example text, which only docs/RULES.md and the CLI show (#213)', () => {
  const bundle = read('site/eventline.js');
  const { RULES } = require('../lib');
  // The longest string or example line with no quote, backslash or angle bracket (terser writes --> as --\x3e), so the bundle would hold it verbatim.
  const plain = (xs) => xs.filter((x) => !/['"`\\<>]/.test(x)).sort((a, b) => b.length - a.length)[0];
  const samples = {
    why: plain(RULES.map((r) => r.why)),
    fix: plain(RULES.map((r) => r.fix)),
    example: plain(RULES.filter((r) => r.example).flatMap((r) => `${r.example.bad}\n${r.example.good}`.split('\n'))),
  };
  for (const [field, sample] of Object.entries(samples)) {
    assert.ok(sample && sample.length > 40, `a ${field} sample is long enough to be distinctive`);
    assert.ok(!bundle.includes(sample), `site/eventline.js still holds ${field} text "${sample.slice(0, 50)}": run node scripts/build-site.js`);
  }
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
  for (const literal of ["'https://bytesbybrandon.github.io/productline/eventline/docs/rules/#'", 'xmlns="http://www.w3.org/2000/svg"', "'dotted arrow = decides from (on [...])'"]) assert.ok(bundle.includes(literal), literal);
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

test('every browser bundle is within its gzip limit in bundle-limits.json (spec 065)', () => {
  const { measure, overLimit } = require('../scripts/bundle-sizes');
  assert.deepEqual(overLimit(measure()), []);
});

test('bundle-limits.json lists exactly the bundles the site build writes, so a new bundle needs a limit (spec 065)', () => {
  const { bundles } = require('../scripts/build-site');
  // build-site.js writes bundle main as site/eventline.js and every other bundle as site/<name>.js.
  const files = Object.keys(bundles()).map((name) => `site/${name === 'main' ? 'eventline' : name}.js`).sort();
  assert.deepEqual(Object.keys(require('../scripts/bundle-sizes').limits()).sort(), files);
});

/* site/diagrams.js (#196): every diagram but the board, loaded by the page when first needed. */
const KINDS = ['eventmodel', 'context', 'contextmap', 'flow'];
const DIAGRAM_TEXTS = () => [...fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, read(`examples/${f}`)]), ['fixtures/links-flow.dsl', read('test/fixtures/links-flow.dsl')]];
const outcome = (f) => { try { return f(); } catch (err) { return `throws ${err.code || err.message}`; } };
function browser(withDiagrams) {
  const vm = require('node:vm');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(read('site/eventline.js'), sandbox);
  if (withDiagrams) vm.runInContext(read('site/diagrams.js'), sandbox);
  return sandbox.window;
}

test('site/eventline.js alone draws the board without links and needs site/diagrams.js for everything else (#196)', () => {
  const b = browser(false).eventline;
  for (const [name, text] of DIAGRAM_TEXTS()) {
    const model = b.parse(text);
    assert.equal(b.render(model, 'eventmodel', 'svg', 'dark'), render(parse(text), 'eventmodel', 'svg', 'dark'), `${name}: run node scripts/build-site.js`);
    for (const kind of KINDS.slice(1)) assert.equal(outcome(() => b.render(model, kind, 'svg', 'dark')), 'throws NOT_LOADED', `${name} ${kind}`);
    assert.equal(outcome(() => b.render(model, 'eventmodel', 'svg', 'dark', { links: true })), 'throws NOT_LOADED', `${name} board with links`);
    for (const format of ['mermaid', 'dot']) assert.equal(outcome(() => b.render(model, 'eventmodel', format)), 'throws NOT_LOADED', `${name} ${format}`);
  }
  // check() builds the context diagram to test the fixture's @link target.
  assert.equal(outcome(() => b.check(b.parse(read('test/fixtures/links-flow.dsl')))), 'throws NOT_LOADED');
  assert.match(outcome(() => b.render(b.parse(dsl), 'context')), /^throws NOT_LOADED$/);
});

test('with site/diagrams.js loaded, every diagram, link and check is what lib/ gives, so the split file is never stale (#196)', () => {
  const lib = require('../lib');
  const b = browser(true).eventline;
  for (const [name, text] of DIAGRAM_TEXTS()) {
    for (const kind of KINDS) for (const format of ['svg', 'mermaid', 'dot']) for (const links of [false, true]) {
      const got = outcome(() => b.render(b.parse(text), kind, format, 'dark', { links }));
      assert.equal(got, outcome(() => render(parse(text), kind, format, 'dark', { links })), `${name} ${kind} ${format} links ${links}: run node scripts/build-site.js`);
      assert.notEqual(got, 'throws NOT_LOADED');
    }
    for (const profile of ['core', 'eventmodeling', 'slicerm']) assert.equal(JSON.stringify(b.check(b.parse(text), { profile })), JSON.stringify(lib.check(lib.parse(text), { profile })), `${name} (${profile}): run node scripts/build-site.js`);
  }
  // A kind the model cannot draw throws its own code once the file is there, as lib/ does.
  assert.equal(outcome(() => b.render(b.parse(read('examples/rate-limiter.dsl')), 'flow')), 'throws NO_FLOWS');
});

test('site/diagrams.js holds its own modules and takes the shared ones from site/eventline.js (#196)', () => {
  const { bundles, SHARED } = require('../scripts/build-site');
  const b = bundles();
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  const shared = SHARED.map(rel).sort();
  const split = ['lib/diagram/export.js', 'lib/diagram/flow.js', 'lib/diagram/graph.js', 'lib/diagram/layout.js', 'lib/diagram/system.js', 'scripts/diagrams-entry.js'];
  assert.deepEqual([...b.diagrams.bundled].sort(), split);
  assert.deepEqual([...b.diagrams.external].sort(), shared);
  for (const f of shared) assert.ok(b.main.bundled.includes(f), `${f} is bundled once, in site/eventline.js`);
  for (const f of ['lib/diagram/system.js', 'lib/diagram/graph.js', 'lib/diagram/export.js']) assert.ok(b.main.external.includes(f), `${f} is a stub in site/eventline.js`);
  assert.ok(b.main.external.includes('lib/rules/catalogue.js'), 'site/eventline.js takes the catalogue without its rule text (#213)');
  for (const f of split) assert.ok(!b.main.bundled.includes(f), `${f} is not in site/eventline.js`);
  const bundle = read('site/diagrams.js');
  assert.ok(bundle.startsWith('/* eventline diagrams, bundled from lib/diagram/ by scripts/build-site.js; needs eventline.js loaded first. Do not edit. */\n'), 'the build banner is the first line');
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

test('the format bundle holds the formatter alone, not a second parser (#30)', () => {
  const bundle = read('site/format.js');
  assert.ok(bundle.startsWith('/* eventline format, bundled from lib/format.js'), 'the build banner is the first line');
  assert.ok(!bundle.includes('Expected a statement') && !bundle.includes('Unclosed "/*"'), 'no parser or comment scanner text');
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
  assert.match(playground, /fit\('fit-width'\)/);
  assert.match(playground, /fit\('fit-height'\)/);
  assert.match(playground, /ev\.key === '9'/);
  assert.match(playground, /wheelState/);
  assert.match(playground, /deltaMode/);
  assert.match(playground, /document\.activeElement !== pgEl\.board/);
});

test('Fit width and Fit height stop at a readable size, and Fit width enlarges only while the whole drawing shows', () => {
  const sandbox = { window: {}, requestAnimationFrame() {} };
  require('node:vm').runInNewContext(read('site/playground.js'), sandbox);
  const { fitScale } = sandbox.window.EventlinePlayground;
  const pane = { w: 800, h: 600 };
  assert.equal(fitScale('fit-width', pane, { w: 1000, h: 500 }), 0.8, 'as wide as the pane');
  assert.equal(fitScale('fit-width', pane, { w: 5000, h: 500 }), 0.55, 'never below the smallest size');
  assert.equal(fitScale('fit-width', pane, { w: 1000, h: 9000 }), 0.8, 'a tall drawing scrolls down, it does not shrink');
  assert.equal(fitScale('fit-width', pane, { w: 200, h: 300 }), 2, 'enlarged as far as the height allows');
  assert.equal(fitScale('fit-width', pane, { w: 700, h: 900 }), 1, 'and never shrunk for its height');
  assert.equal(fitScale('fit-width', { w: 0, h: 0 }, { w: 1000, h: 500 }), 0.55, 'a hidden pane');
  assert.equal(fitScale('fit-height', pane, { w: 5000, h: 720 }), 0.8, 'as high as the pane less its margins');
  assert.equal(fitScale('fit-height', pane, { w: 500, h: 9000 }), 0.55, 'never below the smallest size');
  assert.equal(fitScale('fit-height', pane, { w: 500, h: 288 }), 2, 'Fit height enlarges as before');
});

test('the contexts of a model are in site/eventline.js alone, and one context of every diagram draws once site/diagrams.js loads (#072)', () => {
  const text = read('test/fixtures/context-view/shop.dsl');
  const lib = require('../lib');
  const alone = browser(false).eventline;
  assert.equal(JSON.stringify(alone.contexts(alone.parse(text))), JSON.stringify(lib.contexts(lib.parse(text))));
  assert.equal(alone.contextOf(alone.parse(text), 'countStock'), 'Stock');
  assert.equal(alone.render(alone.parse(text), 'eventmodel', 'svg', 'dark', { context: 'Stock' }), render(parse(text), 'eventmodel', 'svg', 'dark', { context: 'Stock' }));
  const b = browser(true).eventline;
  for (const kind of ['context', 'contextmap']) {
    const got = b.render(b.parse(text), kind, 'svg', 'dark', { context: 'Stock' });
    assert.equal(got, render(parse(text), kind, 'svg', 'dark', { context: 'Stock' }), `${kind}: run node scripts/build-site.js`);
    assert.match(got, / · Stock/);
  }
  const flows = `${text}\nflow Counting { Stock.countStock }\n`;
  assert.equal(b.render(b.parse(flows), 'flow', 'svg', 'dark', { context: 'Stock' }), render(parse(flows), 'flow', 'svg', 'dark', { context: 'Stock' }));
  assert.equal(outcome(() => b.render(b.parse(flows), 'flow', 'svg', 'dark', { context: 'Catalog' })), 'throws NO_FLOWS');
});
