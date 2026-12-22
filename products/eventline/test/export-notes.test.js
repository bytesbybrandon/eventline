'use strict';

/* Issues #145 and #146: Mermaid and DOT carry the notes the SVG draws under command and read model boxes, in the SVG's order,
 * and Mermaid writes <, > and & in labels as #60;, #62; and #38;. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, render } = require('../lib');
const { buildBoard, boardToGraph, noteOrder } = require('../lib/diagram/board');
const { noteLines } = require('../lib/diagram/geometry');
const { toMermaid, toDot } = require('../lib/diagram/export');
const { BUILDERS } = require('../lib/diagram/system');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const FULL = `actor carrier
event swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId))
event pair-matched { swiperId, targetId }

carrier -> swipeRight(swiperId, targetId) @source(system="Carrier", version="v2") @append(#pair) @conflict(retry=3) @note("hidden tooltip text")
  @returns(Match { swiperId, targetId } from pair-matched | swiped-right) @position
  on [user-authenticated(swiperId), swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes]
  --[count(pairSwipes) > 3]--> reject TOO_MANY
  --[default]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]

readmodel Matches(swiperId) = [pair-matched*(swiperId), profile-hidden*(swiperId)] => { targetId } @update(async)
  @awaits(swipeRight) @trigger(type=ui, name="MatchScreen")
`;
const CMD_LINES = ['translates from Carrier v2', 'checks user-authenticated (assumed) (not in append)', 'rejects TOO_MANY if count(pairSwipes) > 3', 'append #pair; retry 3', 'returns Match | swiped-right + position'];
const VIEW_LINES = ['from profile-hidden', 'read in MatchScreen', 'awaits swipeRight'];
/* Every quoted label text, without the markup eventline writes. */
const labels = (mm) => (mm.match(/"[^"]*"/g) || []).join('').replace(/<br\/>|<\/?i>/g, '');
const node = (out, label) => out.split('\n').find((l) => l.includes(`"${label}`));

test('noteOrder: translates from and checks, then refusals, then the other notes; empty without lines', () => {
  const b = buildBoard(parse(FULL));
  assert.deepEqual(noteOrder(b.nodes.find((n) => n.id === 'cmd:swipeRight')), CMD_LINES);
  assert.deepEqual(noteOrder(b.nodes.find((n) => n.id === 'view:Matches')), VIEW_LINES);
  assert.deepEqual(noteOrder({ notes: [] }), []);
  assert.deepEqual(noteOrder({}), []);
});

test('US1: Mermaid and DOT carry every note kind in the SVG order, after the sub-label', () => {
  const mm = render(parse(FULL), 'eventmodel', 'mermaid');
  const esc = (s) => s.replace(/#/g, '#35;').replace(/>/g, '#62;');
  assert.match(node(mm, 'swipeRight('), new RegExp(`\\["swipeRight\\(swiperId, targetId\\)<br/><i>state change</i>${CMD_LINES.map((l) => `<br/>${esc(l)}`).join('').replace(/[()|+]/g, '\\$&')}"\\]$`));
  assert.ok(node(mm, 'Matches(').endsWith(`<br/><i>state view</i>${VIEW_LINES.map((l) => `<br/>${l}`).join('')}"]`));
  const dot = render(parse(FULL), 'eventmodel', 'dot');
  assert.ok(node(dot, 'swipeRight(').includes(`label="swipeRight(swiperId, targetId)\\nstate change\\n${CMD_LINES.join('\\n')}" shape=box`));
  assert.ok(node(dot, 'Matches(').includes(`label="Matches(swiperId)\\nstate view\\n${VIEW_LINES.join('\\n')}" shape=box`));
  for (const out of [mm, dot]) assert.doesNotMatch(out, /hidden tooltip text/);
});

test('US1: no note adds a node or an arrow; a box with no lines keeps its label', () => {
  const b = buildBoard(parse(FULL));
  const g = boardToGraph(b);
  assert.equal(g.nodes.length, b.nodes.filter((n) => !n.repeatOf).length);
  assert.equal(g.edges.length, b.edges.length);
  for (const n of g.nodes) assert.ok(!('refusals' in n), n.id);
  for (const n of g.nodes.filter((x) => !x.notes)) assert.deepEqual(noteOrder(b.nodes.find((x) => x.id === n.id)), [], n.id);
  const mm = render(parse(FULL), 'eventmodel', 'mermaid');
  assert.ok(mm.includes('["pair-matched"]'));
});

test('US1: examples/swipe-right.dsl keeps its append, response and awaits notes in Mermaid and DOT', () => {
  const m = parse(read('examples/swipe-right.dsl'));
  const mm = render(m, 'eventmodel', 'mermaid');
  assert.ok(node(mm, 'swipeRight(').endsWith('<br/>rejects DAILY_LIMIT if count(today) #62;= 100<br/>append #35;pair; retry 3<br/>returns Match | swiped-right + position"]'));
  assert.ok(node(mm, 'Matches(').endsWith('<br/>awaits swipeRight"]'));
  const dot = render(m, 'eventmodel', 'dot');
  assert.ok(node(dot, 'swipeRight(').includes('\\nrejects DAILY_LIMIT if count(today) >= 100\\nappend #pair; retry 3\\nreturns Match | swiped-right + position"'));
});

test('US1: a long checks note stays one line in Mermaid and DOT, and the SVG still wraps it', () => {
  const m = parse(read('examples/twitter-pure.dsl'));
  const line = 'checks user-authenticated (assumed), tweet-exists (assumed)';
  for (const f of ['mermaid', 'dot']) assert.ok(render(m, 'eventmodel', f).includes(line), f);
  const box = buildBoard(m).nodes.find((n) => (n.notes || []).includes(line));
  assert.ok(noteLines(box).length > 1);
});

test('US2: #146 model writes #60; and #38; in the Mermaid sub-label and leaves DOT as written', () => {
  const text = 'user -> a(id)\n  --[x < 3 & y]--> [a-done { id }]\n  --[default]--> [b-done { id }]\n';
  assert.ok(render(parse(text), 'eventmodel', 'mermaid').includes('["a-done<br/><i>if x #60; 3 #38; y</i>"]'));
  assert.ok(render(parse(text), 'eventmodel', 'dot').includes('[label="a-done\\nif x < 3 & y" '));
});

test('US2: an event model arrow label with > is escaped', () => {
  const mm = render(parse(read('examples/rate-limiter.dsl')), 'eventmodel', 'mermaid');
  assert.match(mm, /\|"[^"]*violationsLastHour #62; 50[^"]*"\|/);
  assert.doesNotMatch(labels(mm), /[<>&]/);
});

test('US2: every Mermaid label kind escapes <, >, & once, keeps # and " escapes, and leaves markup and hrefs alone', () => {
  const raw = 'a<b>c&d#e"f';
  const want = 'a#60;b#62;c#38;d#35;e#quot;f';
  const graph = {
    direction: 'LR',
    nodes: [{ id: 'x', label: raw, kind: 'command', sub: raw, notes: [raw] }, { id: 'y', label: 'y', kind: 'event', sub: '' }],
    edges: [{ from: 'x', to: 'y', label: raw }],
    groups: [{ id: 'g', label: raw, members: ['y'] }],
  };
  const mm = toMermaid(graph, new Map([['x', [{ href: 'a.svg#x&y', title: 'Open <x>' }]]]));
  assert.ok(mm.includes(`n0["${want}<br/><i>${want}</i><br/>${want}"]`));
  assert.ok(mm.includes(`subgraph g0["${want}"]`));
  assert.ok(mm.includes(`n0 -->|"${want}"| n1`));
  assert.ok(mm.includes('click n0 href "a.svg#x&y" "Open <x>"'));
  assert.ok(toDot(graph).includes(`n0 [label="a<b>c&d#e\\"f\\na<b>c&d#e\\"f\\na<b>c&d#e\\"f" `));
});

test('US2: a system diagram (context) escapes its node, sub-label, arrow and group labels', () => {
  const g = BUILDERS.context(parse(read('examples/payment-webhook.dsl')));
  g.groups = [{ id: 'sys', label: 'system', members: ['sys'] }]; // the context diagram draws no group of its own
  const mark = (s) => `${s} <&>`;
  g.nodes = g.nodes.map((n) => ({ ...n, label: mark(n.label), sub: n.sub && mark(n.sub) }));
  g.edges = g.edges.map((e) => ({ ...e, label: e.label && mark(e.label) }));
  g.groups = (g.groups || []).map((x) => ({ ...x, label: mark(x.label) }));
  assert.ok(g.groups.length && g.edges.some((e) => e.label));
  const mm = toMermaid(g);
  assert.doesNotMatch(labels(mm), /[<>&]/);
  assert.equal(mm.split('#60;#38;#62;').length - 1, g.nodes.length + g.nodes.filter((n) => n.sub).length + g.edges.filter((e) => e.label).length + g.groups.length);
});
