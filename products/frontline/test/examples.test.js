import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { frontline } from '../src/index.js';
import { drawScreen, drawPage } from '../src/design.js';
import { examplesOf } from '../src/examples.js';

const require = createRequire(import.meta.url);
const { parse } = require('eventline-axi/parser');
const { check } = require('eventline-axi');
const text = readFileSync(new URL('./fixtures/examples.dsl', import.meta.url), 'utf8');
const run = (dsl) => frontline(dsl, { parse, check });
const drawn = (name, dsl = text) => { const r = run(dsl); return drawScreen(r, { screen: r.screens.find((s) => s.name === name) }); };
const bodyRows = (html) => html.split('<tbody>')[1].split('</tbody>')[0].split('</tr>').slice(0, 3);

test('FR-035: the arguments of when fill the inputs of that command, and the scenario is named', () => {
  const form = drawn('ToolsPage').split('<h3>Add tool</h3>')[1].split('</section>')[0];
  assert.match(form, /value="Drill &quot;9000&quot;"/);
  assert.match(form, /type="date" autocomplete="off" value="2026-03-05"/);
  assert.match(form, /type="checkbox" checked/);
  assert.match(form, /<span>Deposit<\/span><input[^>]*autocomplete="off">/, 'the first scenario gives no deposit, and a second one is not mixed in');
  assert.match(form, /Example from the scenario “The clerk adds a drill”/);
  assert.doesNotMatch(drawn('ToolsPage'), /Prose/);
});

test('FR-035: a list shows the events of the one source that gives most of its fields', () => {
  const html = drawn('ToolsPage');
  const rows = bodyRows(html);
  assert.match(rows[0], /Saw &lt;b&gt;&amp; &quot;co&quot;&lt;\/b&gt;/, 'markup in a value is text');
  assert.match(rows[1], /Drill.*2026-03-05/);
  assert.match(rows[2], /g-bar/);
  assert.doesNotMatch(html, /Handsaw|Saw again/, 'not another source, nor a second event for the same tool');
  assert.match(html, /Each row with values is one tool-added event, from the scenario “The clerk adds a drill”/);
  assert.match(rows[0], /data-label="Deposit"><span class="g-bar"/, 'a computed field stays a bar');
});

test('FR-035: of two sources that give as many fields, the first the read model names is used', () => {
  assert.match(drawn('NamesPage'), /Handsaw/);
  assert.doesNotMatch(drawn('NamesPage'), /Drill/);
});

test('FR-036: a record shows one event, and what it does not give stays a bar', () => {
  const html = drawn('ToolPage');
  assert.match(html, /<dt>Name<\/dt><dd>Drill<\/dd>.*<dt>Deposit<\/dt><dd>35<\/dd>/);
  assert.match(html, /<dt>Repairs<\/dt><dd><span class="g-bar"/);
  assert.match(html, /The values are one tool-added event, from the scenario “The clerk adds a drill”/);
});

test('FR-036: the page says once whether the model holds examples', () => {
  const says = (dsl) => drawPage(run(dsl)).match(/Example values come from|The model holds no examples/g);
  assert.deepEqual(says(text), ['Example values come from']);
  assert.deepEqual(says(text.replace(/^ *(given|when|then) .*\n/gm, '')), ['The model holds no examples']);
});

test('FR-036: only a stated value is an example', () => {
  const one = (fields, shape = 'v: text') => examplesOf(parse(`actor A { auth: session }\ncontext C {\n  boundary T(id)\n  A -> go(id: id) in T(id)\n    --[default]--> [e { v }]\n    scenario "s" {\n      given [e { ${fields} }]\n      when go()\n      then [e]\n    }\n  readmodel L() = [e*] => { ${shape} }\n    @query(returns=list)\n}\n`)).views.values().next().value?.rows[0].values.get('v');
  assert.deepEqual(['v: 4.50', 'v: true', "v: 'a b'", 'v: "" ', 'v', 'v: v', 'v: now()', 'v: ["a", "b"]'].map((f) => one(f)), ['4.50', 'true', 'a b', undefined, undefined, undefined, undefined, undefined]);
  assert.deepEqual(['v', 'v: e.v', 'v: other.v', 'v: w', 'v: upper(v)'].map((shape) => one('v: 1, w: 2', shape)), ['1', '1', undefined, undefined, undefined]);
});
