// The tokens file (spec 080 FR-018 to FR-025, FR-041 to FR-043). The two brand files are the mock's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { frontline } from '../src/index.js';
import { TOKENS, PLAIN, readTokens, writeTokens, drawPage, drawScreen } from '../src/design.js';
import { contrastOf } from '../src/tokens.js';
import { here, parse, check } from './helpers.js';

const mock = (name) => fs.readFileSync(path.join(here, '../../../specs/068-frontline/mocks/models', name), 'utf8');
const billing = frontline(fs.readFileSync(path.join(here, 'fixtures', 'billing.dsl'), 'utf8'), { parse, check });
const read = (file) => readTokens(JSON.stringify(file));
// A file that sets one name, by its path.
const one = (name, token, more = {}) => ({ ...more, ...name.split('.').reduceRight((inner, key) => ({ [key]: inner }), token) });
const value = (name, $value, more) => { const t = read(one(name, { $value }, more)); assert.deepEqual(t.problems, []); return t.theme[name]; };
const problem = (file) => { const t = typeof file === 'string' ? readTokens(file) : read(file); assert.equal(t.ok, false); assert.equal(t.theme, null); assert.equal(t.problems.length, 1); return t.problems[0].message; };

test('the mock\'s two files are read, with every pair of theirs at 4.5 to 1 or more', () => {
  for (const [name, accent] of [['billing.tokens.json', '#0a6349'], ['tool-library.tokens.json', '#ff7a45']]) {
    const t = readTokens(mock(name));
    assert.deepEqual([t.problems, t.set, t.unused], [[], null, { count: 0, names: [] }]);
    assert.equal(t.theme['color.accent'], accent);
    assert.equal(t.rows.filter((r) => r.from === 'file').length, 18);
    assert.equal(t.contrast.some((c) => c.changed), false);
  }
});

test('FR-019: the standard\'s form of each kind, and the short form', () => {
  const srgb = (components, more) => ({ colorSpace: 'srgb', components, ...more });
  assert.equal(value('color.accent', srgb([1, 0.5, 0])), '#ff8000');
  assert.equal(value('color.accent', srgb([0, 0, 0], { alpha: 1, hex: '#ffffff' })), '#000000');
  assert.equal(value('color.accent', { colorSpace: 'oklch', components: [0.5, 0.1, 160], hex: '#0A6349' }), '#0a6349');
  assert.equal(value('color.accent', '#0A6349'), '#0a6349');
  assert.equal(value('radius.card', { value: 16, unit: 'px' }), '16px');
  assert.equal(value('radius.card', '0.5rem'), '0.5rem');
  assert.equal(value('radius.card', 12), '12px');
  assert.equal(value('font.title-spacing', '-1px'), '-1px');
  assert.equal(value('font.body', 'Inter'), '"Inter", system-ui, sans-serif');
  assert.equal(value('font.body', ['IBM Plex Sans', 'serif']), '"IBM Plex Sans", serif');
  assert.equal(value('font.heading-weight', 'semi-bold'), '600');
  assert.equal(value('font.heading-weight', 750), '750');
  assert.equal(value('font.line-height', 1.7), '1.7');
  assert.equal(value('shadow.card', 'none'), 'none');
  const shadow = { color: srgb([0, 0, 0], { alpha: 0.2 }), offsetX: { value: 0, unit: 'px' }, offsetY: '2px', blur: 8, spread: '0px' };
  assert.equal(value('shadow.card', shadow), '0px 2px 8px 0px #00000033');
});

test('FR-019 and FR-042: a value in another form, or out of range, is refused with the form to write', () => {
  for (const [name, bad, form] of [
    ['color.accent', 'rgb(1, 2, 3)', '"#0a6349"'], ['color.accent', '#abc', '"#0a6349"'], ['color.accent', '#0a634980', '"#0a6349"'],
    ['color.accent', { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.5 }, '"#0a6349"'], ['color.accent', { colorSpace: 'srgb', components: [0, 0, 'none'] }, '"#0a6349"'],
    ['color.accent', { colorSpace: 'srgb', components: [10, 99, 73] }, '"#0a6349"'], ['color.accent', { colorSpace: 'oklch', components: [0.5, 0.1, 160] }, '"#0a6349"'], ['color.accent', 7, '"#0a6349"'],
    ['radius.card', '2em', '"16px", from 0 to 9999 px'], ['radius.card', '-1px', '"16px", from 0 to 9999 px'], ['radius.card', { value: '16', unit: 'px' }, '"16px"'], ['font.body-size', 2, '"16px", from 10 to 32 px'],
    ['font.body', 'Inter, sans-serif', '["Inter", "sans-serif"]'], ['font.body', [], '["Inter", "sans-serif"]'], ['font.body', 'x"; } body { display: none', '["Inter", "sans-serif"]'], ['font.body', '</style><script>', '["Inter", "sans-serif"]'],
    ['font.heading-weight', 'Bold', '600, from 1 to 1000'], ['font.heading-weight', 0, '600'], ['font.line-height', '1.5', '1.5, from 1 to 3'],
    ['shadow.card', '0 2px 8px #000', '"none" or {'], ['shadow.card', [{}], '"none" or {'], ['shadow.card', { inset: true }, '"none" or {'],
    ['color.accent', { components: [0, 0, 0], hex: '#0a6349' }, '"#0a6349"'], ['color.accent', { colorSpace: 'hsl', hex: '#0a6349' }, '"#0a6349"'],
    ['color.accent', { colorSpace: 'hsl', components: [1, 2, 3], hex: ['#0a6349'] }, '"#0a6349"'],
  ]) {
    const message = problem(one(name, { $value: bad }));
    assert.ok(message.startsWith(`${name} cannot be `) && message.includes(`Write ${form}`), message);
  }
});

test('FR-020: a kind comes from $type, the token\'s own or its nearest group\'s; number is taken for a size or a weight', () => {
  assert.equal(value('color.accent', '#0a6349'), '#0a6349');
  assert.equal(read({ $type: 'dimension', color: { $type: 'color', accent: { $value: '#0a6349' } } }).ok, true);
  assert.equal(read({ radius: { $type: 'number', card: { $value: 4 } } }).theme['radius.card'], '4px');
  assert.equal(read({ font: { 'body-weight': { $type: 'number', $value: 450 } } }).theme['font.body-weight'], '450');
  assert.match(problem({ color: { $type: 'dimension', accent: { $value: '#0a6349' } } }), /^color\.accent has the \$type "dimension", and this name needs "color"\. Write "#0a6349"/);
  assert.match(problem({ color: { accent: { $type: 'number', $value: 3 } } }), /has the \$type "number"/);
});

test('FR-021: an alias is followed through any number of steps; a loop, a missing target and a wrong kind are problems', () => {
  const brand = { brand: { $type: 'color', green: { $value: '{brand.base}' }, base: { $value: '#0a6349' } } };
  const t = read(one('color.accent', { $value: '{brand.green}' }, brand));
  assert.equal(t.theme['color.accent'], '#0a6349');
  assert.equal(t.unused.count, 0);
  assert.equal(problem(one('color.accent', { $value: '{brand.red}' }, brand)), 'color.accent points at brand.red, which is not in the file. Write "#0a6349"');
  assert.match(problem({ color: { accent: { $value: '{a.b}' } }, a: { b: { $value: '{color.accent}' } } }), /is a loop of aliases: a\.b > color\.accent > a\.b/);
  assert.match(problem(one('color.accent', { $value: '{size.m}' }, { size: { m: { $type: 'dimension', $value: '4px' } } })), /points at size\.m, which has the \$type "dimension"/);
  assert.match(problem(one('color.accent', { $value: '{constructor}' })), /which is not in the file/);
  const part = { color: '{brand.green}', offsetX: 0, offsetY: '{nope}', blur: 0, spread: 0 };
  assert.match(problem(one('shadow.card', { $value: part }, brand)), /^shadow\.card has a wrong offsetY: it points at nope, which is not in the file/);
  assert.equal(value('shadow.card', { ...part, offsetY: 1 }, brand), '0px 1px 0px 0px #0a6349ff');
});

test('FR-042: a wrong shadow names the part, and a wrong value behind an alias names the alias', () => {
  const good = { color: '#000000', offsetX: 0, offsetY: 0, blur: 0, spread: 0 };
  const shadow = (more) => problem(one('shadow.card', { $value: { ...good, ...more } }));
  assert.match(shadow({ blur: undefined }), /^shadow\.card has no blur\. Write "none" or \{/);
  assert.equal(shadow({ blur: '300px' }), 'shadow.card has a wrong blur: it cannot be "300px". Write "16px", from 0 to 200 px');
  assert.match(shadow({ color: '#00000033' }), /has a wrong color: it cannot be "#00000033"\. Write "#000000", or \{ "colorSpace": "srgb", .*"alpha": 0\.2 \}/);
  for (const alpha of [2, -1, '0.5']) assert.match(shadow({ color: { colorSpace: 'srgb', components: [0, 0, 0], alpha } }), /has a wrong color: it cannot be an object with colorSpace, components, alpha/);
  const many = read(one('shadow.card', { $value: { ...good, color: 'red', offsetY: '3em', blur: -1, spread: undefined } }));
  assert.deepEqual([many.theme, many.problems.map((p) => p.message.split(/[:.] /)[0])], [null, ['shadow.card has a wrong offsetY', 'shadow.card has a wrong blur', 'shadow.card has no spread', 'shadow.card has a wrong color']]);
  assert.equal(value('shadow.card', { ...good, offsetX: '-200px', offsetY: -1, spread: '-4px' }), '-200px -1px 0px -4px #000000ff');
  for (const part of ['offsetX', 'offsetY', 'spread']) for (const size of [-201, 201]) assert.match(shadow({ [part]: size }), /from -200 to 200 px$/);
  const through = ($value) => problem(one('shadow.card', { $value: '{a.s}' }, { a: { s: { $value } } }));
  assert.match(through({ ...good, blur: -1 }), /^shadow\.card points at a\.s, which has a wrong blur: /);
  assert.match(through('soft'), /^shadow\.card points at a\.s, which cannot be "soft"/);
  assert.match(shadow({ inset: true }), /cannot be an inner shadow/);
  assert.equal(problem(one('color.accent', { $value: '{brand.x}' }, { brand: { x: { $value: 'red' } } })), 'color.accent points at brand.x, which cannot be "red". Write "#0a6349"');
});

test('FR-019: font names with marks, signs and other scripts are kept', () => {
  for (const name of ["Levi's", 'M+ 1p', 'Font (Pro)', '.SF NS', 'Noto Sans हिन्दी', '-apple-system']) assert.equal(value('font.body', name), `"${name}", system-ui, sans-serif`);
});

test('FR-041: one group on top that holds the names is read as the file, and named; several are a problem', () => {
  const color = { accent: { $value: '{color.brand}' }, brand: { $value: '#0a6349' } };
  const t = read({ Global: { color }, $metadata: { order: ['Global'] } });
  assert.deepEqual([t.set, t.theme['color.accent']], ['Global', '#0a6349']);
  assert.match(problem({ Light: { color }, Dark: { color } }), /in several groups: Light, Dark/);
});

test('FR-041: inside such a group an alias is looked up in the group, then from the top, and unused tokens are counted over the whole file', () => {
  const brand = { g: { $value: '#0a6349' }, spare: { $value: '#000000' } };
  for (const alias of ['{brand.g}', '{theme.own.g}', '{own.g}']) {
    const t = read({ brand, theme: { color: { accent: { $value: alias }, acent: { $value: '#000000' } }, own: { g: { $value: '#0a6349' } } } });
    assert.deepEqual([t.problems, t.theme['color.accent']], [[], '#0a6349'], alias);
    assert.deepEqual(t.unused, { count: 3, names: ['theme.color.acent'] }, alias);
  }
  const both = { brand: { g: { $value: '#111111' } }, theme: { color: { accent: { $value: '{brand.g}' } }, brand: { g: { $value: '#222222' } } } };
  assert.equal(read(both).theme['color.accent'], '#222222', 'the group comes first');
  assert.match(problem({ $extends: '{x}', theme: { color: { accent: { $value: '#0a6349' } } } }), /uses \$extends/);
});

test('FR-042: every problem is reported in one run, each by its name', () => {
  assert.match(problem('{ color: '), /^the file is not JSON: /);
  for (const none of ['[]', 'null', '3', '{}', '{"colour":{}}']) assert.match(problem(none), /holds none of the names frontline reads/);
  assert.equal(problem({ color: { accent: '#0a6349' } }), 'color.accent has no $value, found "#0a6349". Write { "$value": "#0a6349" }');
  assert.match(problem({ color: { accent: { 500: { $value: '#0a6349' } } } }), /has no \$value, found an object with 500/);
  assert.match(problem({ color: { accent: { $ref: '#/a' } } }), /^color\.accent uses \$ref, which frontline does not read/);
  assert.match(problem({ color: { $extends: '{base}', accent: { $value: '#0a6349' } } }), /uses \$extends/);
  assert.match(problem(one('color.accent', { $value: ['#0a6349'] })), /cannot be a list of 1\./);
  assert.match(problem({ color: { accent: {} } }), /found an object with no keys/);
  assert.match(problem(one('color.accent', { $value: 'x'.repeat(200) })), /cannot be "x{76}\.\.\.\. Write/);
  assert.match(problem(one('shadow.card', { $value: { color: '{a.b}', offsetX: 0, offsetY: 0, blur: 0, spread: 0 } }, { a: { b: { $type: 'number', $value: 1 } } })), /^shadow\.card has a wrong color: it points at a\.b, which has the \$type "number"/);
  const t = read({ color: { accent: { $value: 'red' }, text: null }, radius: { card: { $value: '1em' } } });
  assert.deepEqual(t.problems.map((p) => p.name), ['color.text', 'color.accent', 'radius.card']);
});

test('a hostile file is a problem or ignored, never a throw', () => {
  const deep = `${'{"a":'.repeat(20000)}1${'}'.repeat(20000)}`;
  assert.match(problem(`{"color":{"accent":{"$value":${deep}}}}`), /^color\.accent cannot be an object with a/);
  assert.equal(readTokens(`{"color":{"accent":{"$value":"#0a6349"}},"x":${deep}}`).unused.count, 1);
  assert.equal(readTokens('{"color":{"accent":{"$value":"#0a6349"}},"__proto__":{"color":{"text":{"$value":"red"}}}}').theme['color.text'], PLAIN['color.text']);
  const bad = 'a\u001b\u202e\u2028\u2029';
  const good = { accent: { $value: '#0a6349' } };
  const token = ($value) => ({ [bad]: { $value } });
  const own = read({ [bad]: { color: { ...good, ...token(1) } } });
  assert.deepEqual([own.set, own.unused.names], ['a????', ['a????.color.a????']]);
  for (const file of [one('color.accent', { $value: `{${bad}}` }), one('color.accent', { $value: `{${bad}}` }, token('red')), one('color.accent', { $value: `{${bad}}` }, token(`{${bad}}`)), { [bad]: { color: good }, b: { color: good } }, `{"color": ${bad}`]) {
    const message = problem(file);
    assert.ok(message.includes('?') && !/[\u001b\u202e\u2028\u2029]/.test(message), message);
  }
  const loop = Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`t${i}`, { $value: `{t${(i + 1) % 1000}}` }]));
  assert.match(problem(one('color.accent', { $value: '{t0}' }, loop)), /loop of aliases: t0 > t1 > t2 > t3 > \.\.\. > t0\. /);
  for (const [empty, count] of [[null, 1], [5, 1], ['abc', 1], [{ $value: 1 }, 1], [{}, 0]]) assert.equal(read({ color: good, '': empty }).unused.count, count);
  assert.deepEqual(read({ '': { color: good } }).unused, { count: 0, names: [] });
  assert.match(problem(`{"color": {\n${'"a": 1,\n'.repeat(99999)}"b" 2}}`), /line 100001 column 5/);
});

test('large files made to be slow are read in time', () => {
  const started = performance.now();
  const branches = (depth) => `${'{"t":1,"a":'.repeat(depth)}1${'}'.repeat(depth)}`;
  const accent = '"accent":{"$value":"#0a6349"}';
  assert.equal(readTokens(`{"color":{${accent},"x":${branches(60000)}}}`).unused.count, 60001);
  assert.equal(read({ color: { accent: { $value: '#0a6349' }, ['k'.repeat(300000)]: Object.fromEntries(Array.from({ length: 60000 }, (_, i) => [`c${i}`, 1])) } }).unused.count, 60000);
  assert.equal(readTokens(JSON.stringify({ radius: { card: { $value: `${'1'.repeat(200000)}x` } } })).ok, false);
  // About 0.2 s; the slow forms these replace took 12 s or more, or ran out of memory.
  assert.ok(performance.now() - started < 10000);
});

test('a byte order mark at the start is fine', () => {
  assert.equal(readTokens('\uFEFF{"color":{"accent":{"$value":"#0a6349"}}}').ok, true);
});

test('FR-022: no text of a hostile shadow, line height or other value reaches the page', () => {
  const good = { color: '#000000', offsetX: 0, offsetY: 0, blur: 0, spread: 0 };
  for (const bad of ['1;} body{display:none', '</style><script>alert(1)</script>', 'url(https://evil.example/x)', 'var(--x)', 'calc(1px)', '1.5 !important', ['1.5'], { toString: 'x' }, true, null]) {
    for (const [name, $value] of [['font.line-height', bad], ['shadow.card', bad], ...Object.keys(good).map((part) => ['shadow.card', { ...good, [part]: bad }])]) assert.equal(read(one(name, { $value })).theme, null, `${name} ${JSON.stringify($value)}`);
  }
  // What a good shadow carries beside its five parts is left behind.
  assert.equal(value('shadow.card', { ...good, extra: 'url(https://evil.example/x)', color: { colorSpace: 'srgb', components: [0, 0, 0], hex: '</style>' } }), '0px 0px 0px 0px #000000ff');
});

test('a tokens file styles the drawn screens only, never the page around them', () => {
  const [plain, own] = [drawPage(billing), drawPage(billing, { theme: readTokens(mock('billing.tokens.json')).theme })].map((page) => /<style>([\s\S]*)<\/style>/.exec(page)[1]);
  const added = /\.gen--design \{ --t-[^{}]*\}/.exec(own)[0];
  assert.equal(own.replace(added, ''), plain);
  assert.doesNotMatch(plain.slice(plain.indexOf('\nbody {')), /--t-/);
});

test('FR-023: names left out stay plain, unused tokens are counted, and a misspelt one is named', () => {
  const t = read({ color: { accent: { $value: '#0a6349' }, acent: { $value: '#000000' } }, brand: { x: { $value: 1 }, y: { $value: 2 } } });
  assert.deepEqual(t.unused, { count: 3, names: ['color.acent'] });
  assert.deepEqual(t.theme, { ...PLAIN, 'color.accent': '#0a6349' });
  assert.deepEqual(t.rows.filter((r) => r.from === 'file').map((r) => r.name), ['color.accent']);
});

test('FR-043: a file writeTokens wrote gives the same values back, for the plain theme and for one with every value changed', () => {
  const other = { color: '#123456', dimension: '20px', fontFamily: '"IBM Plex Sans", system-ui, sans-serif', fontWeight: '700', number: '2', shadow: '-3px 2px 8px -1px #12345633' };
  const changed = Object.fromEntries(TOKENS.map(([name, kind, , , range]) => [name, kind === 'dimension' ? `${range[1]}px` : other[kind]]));
  for (const theme of [PLAIN, changed]) {
    const t = readTokens(writeTokens(theme));
    assert.deepEqual([t.problems, t.theme], [[], theme]);
    assert.equal(t.rows.every((r) => r.from === 'file'), true);
  }
  assert.match(writeTokens(PLAIN), /^ {4}"accent": \{ "\$type": "color", "\$value": "#1c1c1c" \},$/m);
});

test('FR-025: text that falls short is drawn in black or white, whichever contrasts more, on that background only', () => {
  const t = read({ color: { text: { $value: '#777777' }, canvas: { $value: '#000000' }, accent: { $value: '#ffee00' }, nav: { $value: '#757575' } } });
  const of = (text, on) => t.contrast.find((c) => c.text === text && c.on === on);
  assert.equal(t.contrast.length, 7);
  assert.deepEqual(of('color.text', 'color.canvas'), { text: 'color.text', on: 'color.canvas', contrast: 4.68, drawn: '#777777', changed: false });
  assert.deepEqual(of('color.text', 'color.surface'), { text: 'color.text', on: 'color.surface', contrast: 4.47, drawn: '#000000', changed: true });
  assert.deepEqual([of('color.on-accent', 'color.accent').drawn, of('color.on-nav', 'color.nav').drawn], ['#000000', '#ffffff']);
  const page = drawPage(billing, { theme: t.theme, tokens: 'brand.json' });
  assert.match(page, /--t-text: #000000;.*--t-on-canvas: #777777;/);
  assert.match(page, /The look comes from brand\.json\. A font shows only where it is installed\./);
  assert.match(page, /color-scheme: light; \}/);
  assert.match(drawPage(billing, { theme: read(one('color.surface', { $value: '#1a1a1f' })).theme }), /color-scheme: dark; \}/);
  assert.equal(t.theme['color.text'], '#777777');
});

test('every background gets text of 4.5 to 1', () => {
  for (let i = 0; i < 4096; i++) {
    const on = `#${[8, 4, 0].map((s) => ((i >> s) & 15).toString(16).repeat(2)).join('')}`;
    const theme = { ...PLAIN, 'color.accent': on, 'color.on-accent': on };
    const drawn = contrastOf(theme)[4].drawn;
    assert.ok(contrastOf({ ...theme, 'color.on-accent': drawn })[4].contrast >= 4.5, on);
  }
});

test('each of the 29 names changes the page, and nothing but the styles and the theme\'s line', () => {
  const plain = drawPage(billing);
  const body = (page) => page.slice(page.indexOf('<main>')).replace(/<p>(No tokens file|The look comes)[^<]*<\/p>/, '');
  const styles = (page) => /<style>[\s\S]*<\/style>/.exec(page)[0];
  const set = { fontFamily: 'Inter', fontWeight: 333, number: 2, shadow: { color: '#000000', offsetX: 0, offsetY: 1, blur: 2, spread: 0 } };
  const same = drawPage(billing, { theme: PLAIN });
  for (const [name, kind, , , range] of TOKENS) {
    const t = read(one(name, { $value: kind === 'dimension' ? range[1] : kind === 'color' ? (name === 'color.on-accent' ? '#ffee00' : '#123456') : set[kind] }));
    const page = drawPage(billing, { theme: t.theme });
    assert.notEqual(styles(page), styles(same), name);
    assert.equal(body(page), body(plain), name);
  }
});

test('drawScreen takes a theme too', () => {
  const [screen] = billing.screens;
  const { theme } = read(one('font.body', { $value: 'Inter' }));
  assert.match(drawScreen(billing, { screen, theme }), /^<div class="gen gen--design" style="[^"<>]*--t-font: &quot;Inter&quot;, system-ui, sans-serif;[^"<>]*"><nav/);
  assert.match(drawScreen(billing, { screen }), /^<div class="gen gen--design"><nav/);
});
