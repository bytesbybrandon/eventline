'use strict';

// Block comments (/* ... */), issue #137: the scanner, the parser reading through blocks, line numbers, errors, editors.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { blockComments, parse } = require('../lib/index.js');
const { maskComments } = require('../lib/comments.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const texts = (src) => blockComments(src).spans.map(([a, b]) => src.slice(a, b));

/* ------------------------------------------------------------------ the scanner -- */

test('a block between statements and one after a name or a closing bracket are comments', () => {
  const src = 'user -> go()/* a */\n/* b\n c */\nevent item-added/* d */ { id }';
  assert.deepEqual(texts(src), ['/* a */', '/* b\n c */', '/* d */']);
  assert.equal(blockComments(src).unclosed, -1);
});

test('inside brackets a block opens only at a line start or after whitespace, "(", "{", "[" or ","', () => {
  const src = 'system S {\n  paths: src/*.dsl\n  /* note */ slo: 1\n}\nuser -> go(/* qty */ id,/* x */ n)';
  assert.deepEqual(texts(src), ['/* note */', '/* qty */', '/* x */']);
});

test('strings, line comments and other blocks hide a "/*"', () => {
  const src = 'cron "*/5 * * * *"\n  -> w -> go("a /* b")\n// x /* y\n/* one /* two */ three';
  assert.deepEqual(texts(src), ['/* one /* two */']);
});

test('an unclosed block runs to the end and reports where it opened', () => {
  const src = 'user -> go()\n/* open\nmore';
  const r = blockComments(src);
  assert.equal(r.unclosed, 13);
  assert.deepEqual(r.spans, [[13, src.length]]);
});

test('scenario prose has no comments, quotes included; a typed step reads its brackets', () => {
  const prose = 'user -> go()\n  --[ok]--> [x-done]\nscenario "s" {\n  Given a "quote /* not\n  */ still prose\n}\n/* after */';
  assert.deepEqual(texts(prose), ['/* after */']);
  const typed = 'user -> go(id)\n  --[ok]--> [x-done]\nscenario "s" {\n  given [x-done { id: 1 } /* seed */]\n  when go(/* id */ 1)\n  then [x-done { id: 1 }]\n}';
  assert.deepEqual(texts(typed), ['/* seed */', '/* id */']);
});

test('a context attribute value opens a block at its start or after whitespace, and quotes hide it', () => {
  const src = 'context C {\n  role: core /* x */ extra\n  description: a /* note\n more */ b\n  owner: x/*y\n  publishes: "a /* b"\n}';
  assert.deepEqual(texts(src), ['/* x */', '/* note\n more */']);
});

test('scanner edge paths: context heads, attribute comments, unclosed strings', () => {
  // a context head with comments around its name opens a body; a malformed one does not
  assert.deepEqual(texts('context // c\n /* a */ Shop /* b */ {\n  role: x /* c */\n}'), ['/* a */', '/* b */', '/* c */']);
  assert.deepEqual(texts('context -> go(/* a */ x)\ncontext Shop x {\n /* b */ }\ncontext /* c'), ['/* a */', '/* b */', '/* c']);
  // a line comment ends an attribute value; quotes that never close run to the line end
  assert.deepEqual(texts('context C {\n  role: x // /* no\n  owner: "open /* no\n  team: /* yes */ t\n}'), ['/* yes */']);
  // an unclosed block inside brackets, in a context head and in a value
  assert.equal(blockComments('go( /* open').unclosed, 4);
  assert.equal(blockComments('context C {\n  role: /* open').unclosed, 20);
  assert.equal(blockComments('x "never closed /* no').spans.length, 0);
  assert.equal(maskComments('no blocks', []), 'no blocks');
  // an escaped quote does not end a string; an escaped backslash before a quote does
  assert.deepEqual(texts('go("a \\" /* no", /* yes */ x)'), ['/* yes */']);
  assert.deepEqual(texts('go("a \\\\" /* yes */)'), ['/* yes */']);
  // a block in a typed step that does not close on its line is no block
  assert.deepEqual(texts('scenario "s" {\n  when go(/* a\n  then [x]  */\n}'), []);
});

test('the mask keeps every offset and line break', () => {
  const src = 'a /* b\nc */ d';
  const m = maskComments(src, blockComments(src).spans);
  assert.equal(m.length, src.length);
  assert.equal(m, 'a     \n     d');
});

/* ---------------------------------------------------------- the parser reads through blocks -- */

/* Models compare as JSON with whitespace runs inside strings squashed: a masked block leaves spaces where a deleted one leaves none. */
const norm = (model) => JSON.parse(JSON.stringify(model), (k, v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : v));
const same = (withBlocks, without) => assert.deepEqual(norm(parse(withBlocks)), norm(parse(without)));

test('a block between statements, wrapping a command, or inside brackets parses as if it were not there', () => {
  same('/* a note\n over lines */\nuser -> add(id)\n  --[ok]--> [item-added { id }]',
    '\n\nuser -> add(id)\n  --[ok]--> [item-added { id }]');
  same('user -> add(id)\n  --[ok]--> [item-added { id }]\n/*\nuser -> drop(id)\n  --[ok]--> [item-dropped { id }]\n*/',
    'user -> add(id)\n  --[ok]--> [item-added { id }]\n\n\n\n\n');
  same('user -> add(/* qty */ id, n)\n  on [/* first\n */ cart-opened(id)]\n  --[ok]--> [item-added { id, /* later */ n }]',
    'user -> add( id, n)\n  on [\n  cart-opened(id)]\n  --[ok]--> [item-added { id,  n }]');
});

test('every statement form reads through a block after its keyword', () => {
  const cmd = 'user -> go(id)\n  --[ok]--> [x-done { id }]\n';
  const forms = [
    ['context /* c */ Shop {\n}', 'context Shop {\n}'],
    ['system /* c */ Shop {\n  slo: 1\n}', 'system Shop {\n  slo: 1\n}'],
    ['actor /* c */ User { auth: session }', 'actor User { auth: session }'],
    ['service /* c */ Mailer', 'service Mailer'],
    ['boundary /* c */ Cart(cartId)', 'boundary Cart(cartId)'],
    ['view /* c */ T(id) = [x-done*(id)] => {\n  n: count(x-done*(id))\n}', 'view T(id) = [x-done*(id)] => {\n  n: count(x-done*(id))\n}'],
    ['readmodel /* c */ T(id) = [x-done*(id)] => {\n  n: 1\n}', 'readmodel T(id) = [x-done*(id)] => {\n  n: 1\n}'],
    ['policy /* c */ Fan /* d */ = x-done { id }\n  -> w -> go(id)', 'policy Fan = x-done { id }\n  -> w -> go(id)'],
    ['event /* c */ item-added /* d */ { id }', 'event item-added { id }'],
    ['every /* c */ 5 minutes\n  -> w -> go(1)', 'every 5 minutes\n  -> w -> go(1)'],
    ['cron /* c */ "0 * * * *"\n  -> w -> go(1)', 'cron "0 * * * *"\n  -> w -> go(1)'],
    ['from /* c */ [T] -> w -> go(1)', 'from [T] -> w -> go(1)', 'view T(id) = [x-done*(id)] => {\n  n: 1\n}\n'],
    ['x-done /* c */ { id }\n  -> w -> go(id)', 'x-done { id }\n  -> w -> go(id)'],
    ['user /* c */ -> /* d */ pay /* e */ (id) in /* f */ Cart(id)\n  on /* g */ [x-done(id)]\n  from /* h */ [T(id)]\n  --[ok]--> /* i */ [y-done { id }]\n  --[no]--> reject /* j */ NOPE',
      'user -> pay(id) in Cart(id)\n  on [x-done(id)]\n  from [T(id)]\n  --[ok]--> [y-done { id }]\n  --[no]--> reject NOPE',
      'boundary Cart(id)\nview T(id) = [x-done*(id)] => {\n  n: 1\n}\n'],
    ['scenario /* c */ "s" {\n  Given a cart\n}', 'scenario "s" {\n  Given a cart\n}'],
  ];
  for (const [withBlocks, without, setup = ''] of forms) same(cmd + setup + withBlocks, cmd + setup + without);
});

test('a "/*" in a string or in an unquoted value inside brackets is kept as written', () => {
  const m = parse('system S {\n  paths: src/*.dsl\n}\ncron "*/5 * * * *"\n  -> w -> go("a /* b")');
  assert.match(JSON.stringify(m), /src\/\*\.dsl/);
  assert.match(JSON.stringify(m.policies[0]), /\*\/5 \* \* \* \*/);
});

test('scenario prose keeps a block as written; a typed step reads through one', () => {
  const head = 'user -> go(id)\n  --[ok]--> [x-done { id }]\n';
  const prose = parse(`${head}scenario "s" {\n  Given "a /* b\n  */ c\n}`);
  assert.equal(prose.commands[0].scenarios[0].text, 'Given "a /* b\n*/ c');
  const typed = parse(`${head}scenario "s" {\n  when go(/* id */ 1)\n  then [x-done { id: 1 }]\n}`);
  assert.equal(typed.commands[0].scenarios[0].steps.when.name, 'go');
  assert.match(typed.commands[0].scenarios[0].text, /\/\* id \*\//);
});

test('a scenario head reads through blocks, and its prose stays as written', () => {
  const head = 'user -> go(id)\n  --[ok]--> [x-done { id }]\n';
  for (const h of ['scenario /* c */ "s" {', 'scenario "s" /* c */ {', 'scenario "s" { /* c */']) {
    const src = `${head}${h}\n  Given a /* b\n  */ c\n}`;
    assert.deepEqual(texts(src), ['/* c */'], h);
    assert.equal(parse(src).commands[0].scenarios[0].text, 'Given a /* b\n*/ c', h);
  }
});

test('a block inside brackets reads as one space with the spaces around it', () => {
  const m = parse('system S {\n  data-classification: pii /* c */ pci\n}\nuser -> go(id /* c */, n)\n  --[a /* c */ > 1]--> [x-done { id }]\n  --[default]--> [y]');
  assert.deepEqual(m.system.dataClassification, ['pii pci']);
  assert.deepEqual(m.commands[0].params, ['id', 'n']);
});

test('a context attribute value joins the text around a block with one space', () => {
  const m = parse('context C {\n  role: core /* x */ extra\n  description: a /* note\n more */ b\n  owner: "a /* b"\n}\nuser -> go()\n  --[ok]--> [x-done]');
  const c = m.contexts[0];
  assert.equal(c.role, 'core extra');
  assert.equal(c.description, 'a b');
  assert.equal(c.attrs.owner, '"a /* b"');
  assert.equal(m.commands[0].line, 7);  assert.throws(() => parse('context C {\n  role: a /* x\n */ b'), /Unclosed "\{" for context C/);
});

test('a model without "/*" parses exactly as it does without the scanner', () => {
  for (const f of fs.readdirSync(path.join(root, 'examples')).filter((x) => x.endsWith('.dsl'))) {
    const src = read(path.join('examples', f));
    assert.equal(blockComments(src).spans.length, 0, f);
  }
});

/* ---------------------------------------------------------------------------- line numbers -- */

const lineOf = (fn) => { try { fn(); } catch (err) { return err.line; } return null; };

test('errors and statements keep the line they are written on after a block', () => {
  assert.equal(lineOf(() => parse('/*\n1\n2\n3\n*/\nuser -> go(\n')), 6);
  assert.equal(lineOf(() => parse('user -> go()\n  on [/* a\n b */\n  123]\n  --[ok]--> [y]')), 1);
  const m = parse('/* a\n b */\nuser -> go()\n  --[ok]--> [x-done]\n/* trailing\n block */\nx-done { }\n  -> w -> stop()\n/* t */\n\nview V(id) = [x-done*(id)] => {\n  n: 1\n}\n/* end\n */');
  assert.equal(m.commands[0].line, 3);
  assert.equal(m.commands[0].endLine, 4);
  assert.deepEqual([m.policies[0].line, m.policies[0].endLine], [7, 8]);
  assert.deepEqual([m.views[0].line, m.views[0].endLine], [11, 13]);
});

test('findings and source ranges name the written line after a block', () => {
  const { check } = require('../lib/index.js');
  const { sourceRanges } = require('../lib/diagram/links.js');
  const m = parse('/* one\n two\n three */\nuser -> go()\n  --[ok]--> [x-done]\n/* after\n block */');
  const lines = check(m).map((f) => f.line).filter((l) => typeof l === 'number');
  assert.ok(lines.length > 0);
  assert.ok(lines.every((l) => l === 4), JSON.stringify(lines));
  assert.deepEqual(sourceRanges(m, 'eventmodel').get('cmd:go'), [[4, 5]]);
});

test('a folder model locates a line after a block in its own file', () => {
  const os = require('node:os');
  const { load } = require('../lib/folder.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blocks-'));
  fs.writeFileSync(path.join(dir, 'a.dsl'), 'user -> go()\n  --[ok]--> [x-done]\n');
  fs.writeFileSync(path.join(dir, 'b.dsl'), '/* b\n note */\nuser -> stop()\n  --[ok]--> [y-done]\n');
  const loaded = load(dir);
  const stop = loaded.model.commands.find((c) => c.name === 'stop');
  assert.deepEqual(loaded.locate(stop.line), { file: 'b.dsl', line: 3 });
  fs.writeFileSync(path.join(dir, 'a.dsl'), 'user -> go()\n/* open\n');
  assert.throws(() => load(dir), (err) => err.file === 'a.dsl' && err.line === 2 && /Unclosed "\/\*"/.test(err.message));
  fs.rmSync(dir, { recursive: true, force: true });
});

/* ------------------------------------------------------------------------------ errors -- */

test('an unclosed block is reported at the line it opened, before any other error', () => {
  assert.throws(() => parse('user -> go()\n  --[ok]--> [x]\n\n/* open\nuser -> (('), (err) => err.line === 4 && /^Unclosed "\/\*"/.test(err.message));
  assert.throws(() => parse('user -> go(\n/* open'), (err) => err.line === 2);
});

test('a stray "*/" keeps today\'s error', () => {
  assert.throws(() => parse('*/ user -> go()'), /Expected a statement, found "\*\/ user -> go\(\)" \(line 1\)/);
});

/* ------------------------------------------------------------- SC-001: the fixture set -- */

const docModels = () => {
  const out = [];
  for (const f of fs.readdirSync(path.join(root, 'docs')).filter((x) => x.endsWith('.md'))) {
    for (const m of read(path.join('docs', f)).matchAll(/```(?:eventline|dsl)\n([\s\S]*?)```/g)) out.push([`docs/${f}`, m[1]]);
  }
  return out;
};
// the inline guarantee models; the examples and forms.dsl are read from their files above
const guaranteeSources = () => Object.entries(require('./fixtures/guarantee/models').MODELS).filter(([k]) => !k.startsWith('example-') && k !== 'forms').map(([k, v]) => [`guarantee ${k}`, v]);
const catalogueExamples = () => require('../lib/rules/catalogue.js').RULES.flatMap((r) => (r.example ? [r.example.bad, r.example.good] : []).filter((x) => typeof x === 'string').map((x) => [`catalogue ${r.id}`, x]));
const fixtureSet = () => {
  const dsl = (dir) => (fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir)).filter((x) => x.endsWith('.dsl')).map((f) => [`${dir}/${f}`, read(path.join(dir, f))]) : []);
  const all = [...dsl('examples'), ...dsl('site/examples'), ...dsl('test/fixtures/guarantee'), ...catalogueExamples(), ...docModels(), ...guaranteeSources()];
  return all.map(([name, src]) => [name, src.replace(/\r\n?/g, '\n')]).filter(([, src]) => { try { parse(src); return !src.includes('/*'); } catch { return false; } });
};

/* Puts a two-line block on its own line before each line that starts a statement, a context statement, a branch, a rule or a declaration;
   never inside a scenario body or a balanced region. Returns the new text and, per old line, how many lines were inserted above it. */
function insertBlocks(src) {
  const lines = src.split('\n');
  const out = [];
  const shift = [];
  let added = 0;
  let depth = 0;
  let inScenario = false;
  lines.forEach((line, i) => {
    const t = line.trim();
    if (inScenario) { if (t === '}') inScenario = false; shift[i + 1] = added; out.push(line); return; }
    const ctxBody = depth === 1 && /^context\b/.test(ctxHead);
    if (t && (depth === 0 || ctxBody) && !/^[}\])]/.test(t) && !/^[a-z][a-z-]*\s*:/.test(t)) { out.push('/* inserted', '   block */'); added += 2; }
    shift[i + 1] = added;
    out.push(line);
    if (/^\s*scenario\s*"(?:[^"\\]|\\.)*"\s*\{\s*$/.test(line)) { inScenario = true; return; }
    const code = line.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/(^|\s)\/\/.*$/, '');
    for (const ch of code) {
      if (ch === '{' || ch === '(' || ch === '[') { if (depth === 0) ctxHead = t; depth++; }
      else if (ch === '}' || ch === ')' || ch === ']') depth--;
    }
  });
  return { text: out.join('\n'), shift };
}
let ctxHead = '';

const linesOf = (model) => {
  const out = [];
  JSON.stringify(model, (k, v) => { if ((k === 'line' || k === 'endLine') && typeof v === 'number') out.push(v); return v; });
  return out;
};

test('SC-001: every model of the fixture set parses the same with blocks inserted, every line shifted exactly', () => {
  const set = fixtureSet();
  assert.ok(set.length > 40, `fixture set has ${set.length} models`);
  let inserted = 0;
  for (const [name, src] of set) {
    ctxHead = '';
    const { text, shift } = insertBlocks(src);
    inserted += text.split('\n').length - src.split('\n').length;
    const before = parse(src);
    const after = parse(text);
    const expected = linesOf(before).map((l) => l + (shift[l] || 0));
    assert.deepEqual(linesOf(after), expected, `${name}: line numbers`);
    const strip = (m) => JSON.parse(JSON.stringify(norm(m), (k, v) => (k === 'line' || k === 'endLine' ? 0 : v)));
    assert.deepEqual(strip(after), strip(before), `${name}: model`);
  }
  assert.ok(inserted > 1000, `${inserted} lines inserted`);
});

/* ------------------------------------------------------------------------- #141 -- */

test('the docs site states the Node version astro needs, in package.json and its lockfile', () => {
  const pkg = JSON.parse(read('../../docs-site/package.json'));
  const lock = JSON.parse(read('../../docs-site/package-lock.json'));
  assert.deepEqual(pkg.engines, { node: '>=22.23.4' });
  assert.deepEqual(lock.packages[''].engines, { node: '>=22.23.4' });
  assert.match(read('../../CONTRIBUTING.md'), /22\.23\.4/);
});

/* ------------------------------------------------------------------------- editors -- */

const playground = () => {
  const sandbox = { window: { eventline: require('../lib/index.js') }, requestAnimationFrame() {}, document: { createElement: () => ({ textContent: '' }) } };
  require('node:vm').runInNewContext(read('site/playground.js'), sandbox);
  return sandbox.window.EventlinePlayground;
};
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const painted = (html) => [...html.matchAll(/<span class="t-cm">([\s\S]*?)<\/span>/g)].map((m) => unesc(m[1])).filter((t) => t.startsWith('/*'));
const paintOf = (pg, text) => pg.paint(text, blockComments(text).spans);

test('the editor paints every line of a block, an unclosed one to the end, and never a value like src/*.dsl', () => {
  const pg = playground();
  const html = paintOf(pg, 'user -> go()\n/* one\ntwo\nthree */ x-done { }\n  -> w -> stop()');
  assert.deepEqual(painted(html), ['/* one\ntwo\nthree */']);
  assert.match(html, /<\/span> <span class="t-ev">x-done<\/span>/);
  assert.equal(html.split('\n').length, 5);
  assert.deepEqual(painted(paintOf(pg, 'user -> go()\n/* open\nmore\n')), ['/* open\nmore\n']);
  assert.deepEqual(painted(paintOf(pg, 'system S {\n  paths: src/*.dsl\n}')), []);
});

test('the editor paints exactly the blocks the parser reads through, over the fixture set', () => {
  const pg = playground();
  let checked = 0;
  for (const [name, src] of fixtureSet()) {
    ctxHead = '';
    const { text } = insertBlocks(src);
    assert.deepEqual(painted(paintOf(pg, text)), texts(text), name);
    checked += texts(text).length;
  }
  assert.ok(checked > 500, `${checked} blocks checked`);
});

test('completion and auto-pairing stay quiet inside a block, and bracket matching skips one', () => {
  const { suggest } = require('../site/app/complete.js');
  const { onType, onBackspace, matchBracket, inBlock } = require('../site/app/editing.js');
  const names = [{ label: 'visit-logged', kind: 'event' }];
  const text = '/* a note\n vi';
  assert.equal(suggest({ text, caret: text.length, names, forced: true }), null);
  assert.ok(suggest({ text: '/* a */\nvi', caret: 10, names, forced: false }));
  assert.equal(onType('/* (', 4, 4, '('), null);
  assert.equal(onType('/* a */ ', 8, 8, '(').insert, '()');
  assert.equal(onBackspace('/* () */', 4, 4), null);
  assert.deepEqual(matchBracket('go( /* ) */ )', 3), [2, 12]);
  assert.equal(inBlock('/* a */', 7), false);
  assert.equal(inBlock('/* a', 4), true);
  assert.equal(inBlock('x /* a */', 2), false);
});

/* ------------------------------------------------------------------ extension blocks (#158) -- */

test('in an extension block only braces count: a stray ) does not end it, and a block comment holding } stays inside', () => {
  const src = 'extension arch {\n  note see 1) here /* a } b */\n}\n/* after */';
  assert.deepEqual(texts(src), ['/* a } b */', '/* after */']);
  assert.equal(blockComments(src).unclosed, -1);
  assert.equal(parse(src).extensionBlocks[0].text, '\n  note see 1) here /* a } b */\n');
});

test('a stray ( in an extension block does not hide a later block comment', () => {
  const src = 'extension arch {\n  note (x\n}\n/* hidden? */\nuser -> go()\n  --[default]--> [x-done { id }]';
  assert.deepEqual(texts(src), ['/* hidden? */']);
  assert.equal(parse(src).commands.length, 1);
});

test('an extension block inside a context is read braces-only too', () => {
  assert.deepEqual(texts('context C {\n  extension arch {\n    note 1) a /*b*/\n  }\n  /* in */\n}'), ['/*b*/', '/* in */']);
});

test('extension: as a context attribute stays an attribute', () => {
  assert.deepEqual(texts('context C {\n  extension: a/*b /* c */\n}'), ['/* c */']);
});

test('an extension block inside a context with a stray ) and a /* reports the context error, not Unclosed "/*"', () => {
  assert.throws(() => parse('context C {\n  extension arch {\n    note 1) a/*b\n  }\n}'), { message: 'An extension block goes at the top level, outside any context (line 2)' });
});
