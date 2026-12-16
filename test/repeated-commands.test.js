'use strict';

/* Issue #62: a command name written by several actors is one shared command with several callers.
 * The board keeps every caller as its own actor box, a different parameter list is a warning, and the
 * rules that look a command up per caller keep doing so. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const os = require('node:os');
const { parse, check, render, linkMap } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');
const { PROFILES } = require('../lib/rules/catalogue');

const root = path.join(__dirname, '..');
const REPRO = `alice -> save(id) --[default]--> [item-saved { id }]
bob -> save(other) --[default]--> [other-saved { other }]
`;
const board = (text) => buildBoard(parse(text), { showUnused: true });
const node = (b, id) => b.nodes.find((n) => n.id === id);
const edge = (b, from, to) => b.edges.find((e) => e.from === from && e.to === to);
const findings = (text, profile, rule = 'command-signature-mismatch') => check(parse(text), { profile }).filter((f) => f.rule === rule);

test('#62: the reproduction draws both callers on one shared command', () => {
  const b = board(REPRO);
  assert.equal(node(b, 'actor:save').label, 'alice');
  assert.equal(node(b, 'actor:save@bob').label, 'bob');
  assert.equal(node(b, 'cmd:save').label, 'save(id)');
  assert.equal(b.nodes.filter((n) => n.lane === 'command').length, 1);
  assert.deepEqual(node(b, 'actor:save').ranges, [[1, 1]]);
  assert.deepEqual(node(b, 'actor:save@bob').ranges, [[2, 2]]);
  assert.deepEqual(node(b, 'cmd:save').ranges, [[1, 1], [2, 2]]);
  assert.ok(edge(b, 'actor:save@bob', 'cmd:save'));
  assert.ok(edge(b, 'cmd:save', 'evt:item-saved'));
  assert.ok(edge(b, 'cmd:save', 'evt:other-saved'));
});

test('#62: every format draws bob and his parameters', () => {
  const model = parse(REPRO);
  for (const fmt of ['svg', 'mermaid', 'dot']) {
    const out = render(model, 'eventmodel', fmt);
    assert.match(out, /bob/, fmt);
    assert.match(out, /\(other\)/, fmt);
  }
});

test('#62: later callers stack in the command column, in source order', () => {
  const b = board(`alice -> save(id) --[default]--> [a { id }]
carol -> save(id) --[default]--> [c { id }]
bob -> save(id) --[default]--> [d { id }]
`);
  const col = node(b, 'cmd:save').col;
  const ids = ['actor:save', 'actor:save@carol', 'actor:save@bob'];
  assert.deepEqual(ids.map((id) => node(b, id).col), [col, col, col]);
  assert.deepEqual(ids.map((id) => node(b, id).row), [0, 1, 2]);
});

test('#62: actors that differ only by case are one caller', () => {
  const b = board(`Alice -> save(id) --[default]--> [a { id }]
alice -> save(id) --[default]--> [b { id }]
`);
  assert.equal(b.nodes.filter((n) => n.lane === 'actor').length, 1);
  assert.deepEqual(node(b, 'actor:save').ranges, [[1, 1], [2, 2]]);
});

test('#62: a taken slug gets the next free suffix on its own slug', () => {
  const b = board(`alice -> save(id) --[default]--> [a { id }]
a_b -> save(id) --[default]--> [b { id }]
a-b -> save(id) --[default]--> [c { id }]
a-b-2 -> save(id) --[default]--> [d { id }]
`);
  assert.equal(node(b, 'actor:save@a-b').label, 'a_b');
  assert.equal(node(b, 'actor:save@a-b-2').label, 'a-b');
  assert.equal(node(b, 'actor:save@a-b-2-2').label, 'a-b-2');
});

test('#62: the shared box keeps the first slice type, the first named boundary, and @planned from any declaration', () => {
  const text = `boundary Ledger(id)
alice -> save(id) --[default]--> [a { id }]
bob -> save(id) in Ledger(id) @planned --[default]--> [b { id }]
`;
  const b = board(text);
  assert.equal(node(b, 'cmd:save').planned, true);
  const slice = b.slices.find((s) => s.name === 'save');
  assert.equal(slice.type, 'state change');
  assert.ok(slice.nodes.includes('actor:save') && slice.nodes.includes('actor:save@bob'));
  assert.ok(b.groups.find((g) => g.id === 'bnd:Ledger').members.includes('cmd:save'));
});

// #63 combines every route that records one event on its box, across every caller of the shared command.
test('#62: an event recorded by two callers lists both routes on the shared box', () => {
  const b = board(`alice -> save(id) --[small]--> [item-saved { id }] --[default]--> reject NO
bob -> save(id) --[large]--> [item-saved { id }] --[default]--> reject NO
`);
  assert.equal(node(b, 'evt:item-saved').sub, 'if small · large');
});

test('#62: the docs/ACTORS.md model gains an admin box', () => {
  const doc = fs.readFileSync(path.join(root, 'docs', 'ACTORS.md'), 'utf8');
  const block = [...doc.matchAll(/```text\n([\s\S]*?)```/g)].map((m) => m[1]).find((t) => t.includes('admin -> makeRequest'));
  const b = board(block);
  assert.equal(node(b, 'actor:makeRequest').label, 'User');
  assert.equal(node(b, 'actor:makeRequest@admin').label, 'Admin');
  assert.equal(findings(block, 'core').length, 0);
});

test('#62: a different parameter list warns once per differing declaration under every rule set', () => {
  for (const profile of PROFILES) {
    const got = findings(REPRO, profile);
    assert.equal(got.length, 1, profile);
    assert.equal(got[0].severity, 'warn');
    assert.equal(got[0].line, 2);
    assert.equal(got[0].message, 'Command "bob -> save(other)" on line 2 takes other parameters than "alice -> save(id)" on line 1; give one command one parameter list');
  }
});

test('#62: parameter lists differ by name, order, type or optional mark, and equal lists are quiet', () => {
  const two = (a, b) => findings(`alice -> save(${a}) --[default]--> [x { id }]\nbob -> save(${b}) --[default]--> [y { id }]\n`, 'core').length;
  assert.equal(two('id', 'id'), 0);
  assert.equal(two('id: text', 'id: text'), 0);
  assert.equal(two('id, n', 'n, id'), 1);
  assert.equal(two('id: text', 'id: number'), 1);
  assert.equal(two('id', 'id?'), 1);
  const three = findings(`alice -> save(id) --[default]--> [x { id }]
bob -> save(other) --[default]--> [y { other }]
carol -> save(other) --[default]--> [z { other }]
`, 'core');
  assert.deepEqual(three.map((f) => f.line), [2, 3]);
});

test('#62: the warning stays within one context, or outside contexts', () => {
  const across = `context Billing {
  alice -> save(id) --[default]--> [item-saved { id }]
}
context Shop {
  bob -> save(other) --[default]--> [other-saved { other }]
}
`;
  assert.equal(findings(across, 'core').length, 0);
  const within = `context Billing {
  alice -> save(id) --[default]--> [item-saved { id }]
  bob -> save(other) --[default]--> [other-saved { other }]
}
`;
  assert.deepEqual(findings(within, 'core').map((f) => f.line), [3]);
});

test('#62: a caller arrow shows its own parameters only when they differ from the box', () => {
  const label = (text, from) => edge(board(text), from, 'cmd:save').label;
  assert.equal(label(REPRO, 'actor:save'), '');
  assert.equal(label(REPRO, 'actor:save@bob'), '(other)');
  assert.equal(label(`alice -> save(id) --[default]--> [x { id }]
bob -> save(other) @trigger(type=ui, name="Admin") --[default]--> [y { other }]
`, 'actor:save@bob'), 'Admin · (other)');
  assert.equal(label(`alice -> save(id) --[default]--> [x { id }]
alice -> save(other) --[default]--> [y { other }]
`, 'actor:save'), '(id) | (other)');
  assert.equal(label(`alice -> save(id) --[default]--> [x { id }]
bob -> save(other) @trigger(type=ui, name="A") @trigger(type=ui, name="B") --[default]--> [y { other }]
`, 'actor:save@bob'), 'A +1 · (other)');
  assert.equal(label(`alice -> save(id) --[default]--> [x { id }]
bob -> save(aVeryLongParameterName, anotherLongOne) --[default]--> [y { id }]
`, 'actor:save@bob').length <= 32, true);
});

test('#62: deps, policies, the dataflow diagram and links treat the name as one command', () => {
  const text = `${REPRO}item-saved -> worker -> save(id)\n`;
  const b = board(text);
  assert.ok(b.edges.some((e) => /^(rep:\d+:)?cmd:save$/.test(e.to) && e.from.startsWith('pol:'))); // a repeat of the shared box when it sits left of the policy
  assert.equal(b.nodes.filter((n) => n.id.startsWith('cmd:')).length, 1);
  const flow = render(parse(text), 'dataflow', 'mermaid');
  assert.equal((flow.match(/save\(\)/g) || []).length, 1);
  const links = linkMap(parse(text));
  assert.ok((links.dataflow['cmd:save'] || []).some((t) => t.diagram === 'eventmodel' && t.node === 'cmd:save'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'el62-'));
  const file = path.join(dir, 'm.dsl');
  fs.writeFileSync(file, REPRO);
  const out = execFileSync(process.execPath, [path.join(root, 'bin', 'eventline-axi'), 'deps', file, 'save'], { encoding: 'utf8' });
  assert.match(out, /kind: command/);
  assert.match(out, /event:item-saved,event:other-saved/);
});

test('#62: missing-default and scenario-then-mismatch still look a command up per caller', () => {
  const noDefault = `alice -> save(id) --[default]--> [item-saved { id }]
bob -> save(id) --[ok]--> [other-saved { id }]
`;
  const missing = check(parse(noDefault)).filter((f) => f.rule === 'missing-default');
  assert.deepEqual(missing.map((f) => f.line), [2]);
  const scenario = `alice -> save(id) --[default]--> [item-saved { id }]
  scenario "alice records other" {
    when save(id: 1)
    then [other-saved]
  }
bob -> save(id) --[default]--> [other-saved { id }]
`;
  const mismatch = check(parse(scenario)).filter((f) => f.rule === 'scenario-then-mismatch');
  assert.equal(mismatch.length, 1);
});
