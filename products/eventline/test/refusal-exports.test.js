'use strict';

/* Issue #64: every refusal code shows the guards that produce it, on the board (refusals field), in SVG, Mermaid and DOT,
 * and never as an event. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, render } = require('../lib');
const { buildBoard, routeText } = require('../lib/diagram/board');

const ISSUE = 'user -> choose(id) --[bad]--> reject INVALID --[worse]--> reject BLOCKED --[default]--> [choice-made { id }]\n';
const box = (text, name = 'choose') => buildBoard(parse(text)).nodes.find((n) => n.id === `cmd:${name}`);
const draw = (text, fmt) => render(parse(text), 'eventmodel', fmt);

test('routeText writes the cut mark only when it drops a guard', () => {
  const long = 'rejects VERY_LONG_CODE_NAME_HERE_X if ';
  assert.equal(routeText({ guards: ['count(username-claimed) > 0'], default: false }, long, 24, 60), `${long}count(username-claimed)…`);
  assert.equal(routeText({ guards: ['a'], default: true }, long + 'x'.repeat(30), 24, 60), `${long}${'x'.repeat(30)}a · default`);
  assert.equal(routeText({ guards: ['amount > limit', 'tier == gold', 'region in blocked'], default: true }, 'if ', 30, 60), 'if amount > limit · tier == gold · … · default');
  assert.equal(routeText({ guards: ['small', 'large'], default: true }, 'if ', 30, 60), 'if small · large · default');
  assert.equal(routeText({ guards: [], default: true }, 'if ', 30, 60), '');
});

test('US1: the issue model pairs each code with its guard in the refusals field, not in notes', () => {
  const c = box(ISSUE);
  assert.deepEqual(c.refusals, ['rejects INVALID if bad', 'rejects BLOCKED if worse']);
  assert.deepEqual(c.notes, []);
  assert.equal(c.sub, 'state change');
  const b = buildBoard(parse(ISSUE));
  assert.deepEqual(b.nodes.filter((n) => n.kind === 'event').map((n) => n.id), ['evt:choice-made']);
});

test('US1: one code from several guards, the default route, and a box shared across actors', () => {
  const text = 'user -> choose(id) --[bad]--> reject INVALID --[also bad]--> reject INVALID --[bad]--> reject INVALID --[default]--> reject NOPE\n'
    + 'admin -> choose(id) --[worse]--> reject BLOCKED --[odd]--> reject NOPE --[default]--> [choice-made { id }]\n';
  assert.deepEqual(box(text).refusals, ['rejects INVALID if bad · also bad', 'rejects NOPE if odd · default', 'rejects BLOCKED if worse']);
  assert.deepEqual(box('user -> go(id) --[default]--> reject NOPE\n', 'go').refusals, ['rejects NOPE']);
});

test('US1: guards compare before clipping, and the line keeps the code, default and one guard', () => {
  const a = 'the account is overdrawn by more than 1';
  const b = 'the account is overdrawn by more than 2';
  const text = `user -> pay(id) --[${a}]--> reject NO_FUNDS --[${b}]--> reject NO_FUNDS --[default]--> [paid { id }]\n`;
  assert.deepEqual(box(text, 'pay').refusals, ['rejects NO_FUNDS if the account is overdraw… · …']);
  const twoFit = 'user -> pay(id) --[x]--> reject A --[y]--> reject A --[default]--> [paid { id }]\n';
  assert.deepEqual(box(twoFit, 'pay').refusals, ['rejects A if x · y']);
});

test('US1: examples/username.dsl clips its guard to 24 characters', () => {
  const text = fs.readFileSync(path.join(__dirname, '..', 'examples', 'username.dsl'), 'utf8');
  assert.deepEqual(box(text, 'claimUsername').refusals, ['rejects TAKEN if count(username-claimed)…']);
});

test('US1: no refusals key on boxes without refusals, nor on repeat boxes', () => {
  const b = buildBoard(parse('user -> go(id) --[default]--> [went { id }]\n'));
  assert.equal(b.nodes.some((n) => 'refusals' in n), false);
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'examples')).filter((x) => x.endsWith('.dsl'))) {
    const board = buildBoard(parse(fs.readFileSync(path.join(__dirname, '..', 'examples', f), 'utf8')));
    for (const n of board.nodes) if ('refusals' in n) assert.ok(n.kind === 'command' && !n.repeatOf && n.refusals.length, `${f} ${n.id}`);
  }
});

test('US1: the SVG draws both refusal lines under the command box', () => {
  const svg = draw(ISSUE, 'svg');
  assert.match(svg, />rejects INVALID if bad</);
  assert.match(svg, />rejects BLOCKED if worse</);
  assert.doesNotMatch(svg, />rejects INVALID, BLOCKED</);
});

test('US1: refusal lines sit after translates from and checks, before append and response notes', () => {
  const { noteLines } = require('../lib/diagram/geometry');
  const n = { notes: ['translates from x', 'checks a', 'append #p', 'returns y'], refusals: ['rejects A if b'] };
  assert.deepEqual(noteLines(n), ['translates from x', 'checks a', 'rejects A if b', 'append #p', 'returns y']);
});

test('US2: Mermaid and DOT carry the refusal lines in the command label, adding no node or arrow', () => {
  const mm = draw(ISSUE, 'mermaid');
  assert.ok(mm.includes('  n1["choose(id)<br/><i>state change</i><br/>rejects INVALID if bad<br/>rejects BLOCKED if worse"]'), mm);
  assert.equal((mm.match(/^ {2}n\d+\[/gm) || []).length, 3);
  assert.equal((mm.match(/-->/g) || []).length, 2);
  const dot = draw(ISSUE, 'dot');
  assert.ok(dot.includes('  n1 [label="choose(id)\\nstate change\\nrejects INVALID if bad\\nrejects BLOCKED if worse" shape=box style="filled" fillcolor="#ffffff"];'), dot);
  assert.equal((dot.match(/->/g) || []).length, 2);
});

test('US2: a guarded event keeps its condition beside the refusals, and guard text is escaped like the sub-label', () => {
  const text = 'user -> choose(id) --[bad]--> reject INVALID --[vip]--> [vip-chosen { id }] --[default]--> [choice-made { id }]\n';
  for (const fmt of ['mermaid', 'dot', 'svg']) {
    const out = draw(text, fmt);
    assert.match(out, /if vip/);
    assert.match(out, /rejects INVALID if bad/);
  }
  const quoted = 'user -> go(id) --[tag is "#x"]--> reject BAD --[default]--> [went { id }]\n';
  assert.match(draw(quoted, 'mermaid'), /<br\/>rejects BAD if tag is #quot;#35;x#quot;"\]/);
  assert.match(draw(quoted, 'dot'), /\\nrejects BAD if tag is \\"#x\\"" shape=/);
});
