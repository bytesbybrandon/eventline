'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const ROOT = require('../../../pages.json').root;
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const html = read('site/index.html');
const requiredIds = [...read('site/playground.js').match(/REQUIRED_IDS = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

test('the homepage loads the shared playground before its own script', () => {
  assert.ok(html.indexOf('src="playground.js"') > -1);
  assert.ok(html.indexOf('src="playground.js"') < html.indexOf('src="site.js"'));
  assert.ok(html.indexOf('href="playground.css"') < html.indexOf('href="site.css"'));
});
test('the playground code lives in one place', () => {
  assert.ok(!read('site/site.js').includes('function drawBoard'));
  assert.ok(read('site/playground.js').includes('function drawBoard'));
});
test('the homepage has every element the playground needs', () => {
  assert.ok(requiredIds.length > 15);
  for (const id of requiredIds) assert.ok(html.includes(`id="${id}"`), `missing #${id}`);
});
test('the app has every element the playground needs and loads its modules', () => {
  const app = read('site/app/index.html');
  for (const id of requiredIds) assert.ok(app.includes(`id="${id}"`), `missing #${id}`);
  for (const src of ['../eventline.js', '../format.js', '../playground.js', 'store.js', 'session.js', 'zip.js', 'app.js']) assert.ok(app.includes(`src="${src}"`), src);
});

test('the app loads the formatter right after eventline.js, whose parser it uses, and offers Format in the editor bar (#30)', () => {
  const app = read('site/app/index.html');
  assert.ok(app.includes('<script src="../eventline.js"></script>\n<script src="../format.js"></script>'), 'format.js follows eventline.js');
  assert.ok(!read('site/index.html').includes('format.js'), 'only the app loads the formatter');
  assert.match(app, /<div class="pg__bar">[^\n]*<button type="button"[^>]*id="ap-format"[^>]*>Format<\/button>/);
  const js = read('site/app/app.js');
  assert.match(js, /\$\('#ap-format'\)\.disabled = on;/, 'the button is disabled while the model is read-only');
  assert.match(js, /if \(ta\.readOnly\) return;/, 'and does nothing then');
  assert.match(js, /editor\.apply\(window\.EventlineEditing\.replaceAll\(/, 'one edit through the editor, so one undo step');
});

test('the homepage links to the app and the sitemap lists it', () => {
  assert.ok(html.includes('id="pg-open-app"'));
  assert.ok(read('site/sitemap.xml').includes(`${ROOT}app/`));
  for (const f of ['../../docs-site/src/components/Header.astro', '../../docs-site/src/components/Hub.astro']) assert.ok(read(f).includes('href={`${root}app/`}'), f);
});

test('the top bar button and the footer open the app, and the section keeps its id', () => {
  assert.ok(html.includes('<a class="cta cta--bar" href="app/"><span><span class="cta__long">Open the </span>app</span></a>'), 'top bar button opens the app');
  assert.match(read('site/site.css'), /@media \(max-width: 360px\) \{[^}]*\.cta__long \{/);
  const foot = html.match(/<footer class="pf-foot">[\s\S]*?<\/footer>/)[0];
  assert.ok(foot.includes('<a href="#play">Write one</a>'), 'footer links the section');
  assert.ok(foot.includes('<a href="app/">App</a>'), 'footer links the app');
  assert.ok(html.includes('<section id="play"'), 'share links still find the section');
});

test('the section is called Write one and the app is called app', () => {
  const nav = html.match(/<nav class="bar__nav"[\s\S]*?<\/nav>/)[0];
  assert.ok(nav.includes('<a href="#play">Write one</a>'));
  assert.ok(html.includes('<a href="#play">write your own</a>'));
  assert.doesNotMatch(html, />[^<]*Playground[^<]*</);
  assert.ok(read('../../docs-site/src/components/Header.astro').includes('<a class="pg-cta" href={`${root}app/`}>App</a>'));
  assert.ok(read('../../docs-site/src/components/Hub.astro').includes('href={`${root}app/`}>Open the app</a>'));
});

test('board links keep only the addresses the link-url check allows', () => {
  const sandbox = { window: {}, requestAnimationFrame() {} };
  require('node:vm').runInNewContext(read('site/playground.js'), sandbox);
  const { safeHref } = sandbox.window.EventlinePlayground;
  for (const bad of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', '\u0001\tjavascript:x', 'data:text/html,x', 'vbscript:x', '']) assert.equal(safeHref(bad), false, bad);
  for (const ok of ['https://x', 'http://x', ' HTTPS://x', '/a/', './a.svg', '../a.svg', '#d=context', '#d=context&n=Cart']) assert.equal(safeHref(ok), true, ok);
});
test('the board draws under the chosen rule set, so the implied read model appears only under the Event Modeling ones', () => {
  assert.match(read('site/playground.js'), /const o = \{ showUnused: pgShowUnused, profile: pgProfile \};/);
});
test('click-to-source prefers the processor when it shares lines with an implied read model (Event Modeling rule sets)', () => {
  const js = read('site/playground.js');
  assert.match(js, /len === size && el\.dataset\.kind === 'policy'/);
  assert.equal(js.split('closer(el,').length - 1, 2); // one helper, used by the caret and by a finding
});

test('the highlighter knows readmodel', () => {
  const HEAD = new Function(`return ${read('site/playground.js').match(/const HEAD = (\/.*\/);/)[1]}`)();
  assert.equal(HEAD.exec('readmodel Totals(id) = [x-done*(id)] => {')[2], 'readmodel');
});

test('the homepage explains read models and screens, and never mentions a policy lane', () => {
  assert.match(html, /Is a read model a screen\?/);
  assert.doesNotMatch(html, /lane below|policy lane/i);
  assert.doesNotMatch(read('examples/twitter-pure.dsl'), /^view /m);
});

test('the board marks a short -[default]-> line as the default branch', () => {
  assert.match(read('site/site.js'), /--\?\\\[default\\\]--\?>/);
});

test('the highlighter treats policy as a keyword only before a name and =', () => {
  const HEAD = new Function(`return ${read('site/playground.js').match(/const HEAD = (\/.*\/);/)[1]}`)();
  assert.equal(HEAD.exec('policy Fan = x-done { id }')[2], 'policy');
  assert.equal(HEAD.exec('policy -> go(id)'), null);
  assert.equal(HEAD.exec('policy { id } -> w -> go(id)'), null);
});

test('the highlighter treats event as a keyword only before an event name', () => {
  const HEAD = new Function(`return ${read('site/playground.js').match(/const HEAD = (\/.*\/);/)[1]}`)();
  assert.equal(HEAD.exec('event item-added { id }')[2], 'event');
  assert.equal(HEAD.exec('event order-placed')[2], 'event');
  assert.equal(HEAD.exec('event -> go(id)'), null);
  assert.equal(HEAD.exec('event { id } -> w -> go(id)'), null);
  assert.equal(HEAD.exec('event from [Todo] -> w -> go(id)'), null);
});

test('the highlighter treats service as a keyword only before a name and {', () => {
  const HEAD = new Function(`return ${read('site/playground.js').match(/const HEAD = (\/.*\/);/)[1]}`)();
  assert.equal(HEAD.exec('service Billing { kind: internal }')[2], 'service');
  assert.equal(HEAD.exec('service -> go(id)'), null);
});

test('the highlighter colors @tags as an annotation', () => {
  const TOKEN = new Function(`return ${read('site/playground.js').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  assert.equal('event swiped-right { a } @tags(swiper: a)'.match(TOKEN).find((t) => t.startsWith('@')), '@tags');
});

test('the highlighter colors a #tag query like an annotation', () => {
  const TOKEN = new Function(`return ${read('site/playground.js').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  assert.deepEqual('on [swiped-right*(#pair: sorted(a, b)) as t]'.match(TOKEN).filter((t) => /^[@#]/.test(t)), ['#pair']);
  assert.ok(read('../../docs-site/src/code/eventline.tmLanguage.json').includes('"match": "[@#][A-Za-z_][\\\\w-]*(?:\\\\.[A-Za-z_][\\\\w-]*)?"'));
});

test('the highlighter colors a namespaced annotation as one annotation', () => {
  const TOKEN = new Function(`return ${read('site/playground.js').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  assert.deepEqual('user -> go() @arch.op(rps=2000) @my-tool.op @note("x")'.match(TOKEN).filter((t) => t.startsWith('@')), ['@arch.op', '@my-tool.op', '@note']);
  const grammar = JSON.parse(read('../../docs-site/src/code/eventline.tmLanguage.json'));
  assert.equal('@arch.op(rps=2)'.match(new RegExp(grammar.repository.annotation.match))[0], '@arch.op');
});

test('both pages offer the flow diagram tab, and only the playground page has the flow picker (#34)', () => {
  const app = read('site/app/index.html');
  for (const page of [html, app]) assert.match(page, /data-kind="flow"[^>]*>Flows<\/button>/);
  assert.match(html, /<select id="pg-flow"[^>]*hidden><\/select>/);
  assert.ok(!app.includes('id="pg-flow"'), 'the modeling app does not highlight flows');
  assert.ok(!requiredIds.includes('pg-flow'), 'the picker is optional, so the app mounts without it');
  assert.match(read('site/app/practice-ui.js'), /\['flow', 'Flows'\]/);
});

test('the flow picker lights eventline.flowPaths on the board and survives hover tracing (#34)', () => {
  const js = read('site/playground.js');
  assert.match(js, /contextmap: 'context-map', flow: 'flow' \}/);
  assert.match(js, /flow: model\.flows\.length > 0/);
  assert.match(js, /new Set\(eventline\.flowPaths\(model\)\[pgFlow\]\)/);
  assert.match(js, /lit: \(\) => pgFlowLit/);
  const clear = js.match(/function clear\(\) \{[\s\S]*?\n {4}\}/)[0];
  assert.match(clear, /opts\.lit && opts\.lit\(\)/, 'clear() re-applies the picked flow');
});
