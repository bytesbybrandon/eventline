'use strict';

/* --[always]--> [events]: recorded with whichever branch runs (issue #57, specs/006-always-edge). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, ParseError, check, render } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const HEAD = `actor UnauthenticatedUser
boundary Navigator(key)
readmodel ShortUrls(key) = [short-url-created*(key)] => { target }
readmodel Attempts(key) = [navigation-attempted*(key)] => { n: count(navigation-attempted*(key)) }
`;
const CMD = 'UnauthenticatedUser -> navigateTo(key) in Navigator(key)\n  from [ShortUrls(key)]\n';
const ALWAYS = '  --[always]--> [navigation-attempted { key }]\n';
const BRANCHES = ['rateLimited', 'shortUrlExists', '!shortUrlExists'];
const OUTCOME = { rateLimited: 'navigation-blocked', shortUrlExists: 'navigation-succeeded', '!shortUrlExists': 'navigation-failed' };
const branches = (extra = '') => BRANCHES.map((g) => `  --[${g}]--> [${OUTCOME[g]} { key }${extra}]\n`).join('');
const nav = HEAD + CMD + ALWAYS + branches();
const repeated = HEAD + CMD + branches(', navigation-attempted { key }');

const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);

test('US1: an always edge is one group beside the branches, in any form or position', () => {
  const cmd = parse(nav).commands[0];
  assert.equal(cmd.branches.length, 3);
  assert.ok(cmd.branches.every((b) => b.guard !== 'always'));
  assert.deepEqual(cmd.always.emits.map((e) => e.event), ['navigation-attempted']);
  assert.equal(cmd.always.line, 7);
  const short = parse(HEAD + CMD + '  -[always]-> [navigation-attempted { key }]\n' + branches()).commands[0];
  assert.deepEqual(short.always.emits, cmd.always.emits);
  const last = parse(HEAD + CMD + branches() + ALWAYS).commands[0];
  assert.deepEqual(last.always.emits, cmd.always.emits);
  assert.equal(last.branches.length, 3);
  assert.equal(parse('a -> go()\n  --[default]--> [x]').commands[0].always, null);
});

test('US2: misuse of always is a parse error on its line', () => {
  fails('a -> go()\n  --[always]--> [x]\n  --[always]--> [y]\n  --[default]--> [z]', 3, /second always edge/);
  fails('a -> go()\n  --[always]--> [x]', 1, /only an always edge/);
  fails('a -> go()\n  --[always]--> reject NO\n  --[default]--> [z]', 2, /cannot refuse/);
  fails('a -> go()\n  --[always]--> []\n  --[default]--> [z]', 2, /at least one event/);
  fails('a -> go()\n  --[always, x > 1]--> [x]\n  --[default]--> [z]', 2, /stands alone/);
  fails('a -> go()\n  --[!always]--> [x]\n  --[default]--> [z]', 2, /stands alone/);
  fails('event e { id }\ne { id }\n  --[always]--> [x { id }]', 3, /applies to commands/);
  assert.equal(parse('a -> go()\n  --[alwaysOn]--> [x]\n  --[default]--> [z]').commands[0].branches.length, 2, 'a longer word is an ordinary guard');
});

test('US3: checks treat always events as recorded', () => {
  for (const profile of ['core', 'eventmodeling']) {
    const rules = (text) => check(parse(text), { profile }).filter((f) => f.rule !== 'many-events').map((f) => `${f.rule}: ${f.message}`).sort();
    assert.deepEqual(rules(nav), rules(repeated), `${profile}: same findings as repeating the event in each branch, apart from many-events`);
    assert.ok(!rules(nav).some((r) => /navigation-attempted/.test(r) && /assumed|records|nothing/.test(r)), `${profile}: navigation-attempted counts as recorded`);
  }
  const unsourced = check(parse(HEAD + CMD + '  --[always]--> [navigation-attempted { key, who }]\n' + branches()), { profile: 'eventmodeling' });
  const f = unsourced.find((x) => x.rule === 'unsourced-event-field');
  assert.ok(f && f.line === 7 && /who/.test(f.message), 'unsourced-event-field reports on the always line');
  const refusing = check(parse('a -> go()\n  --[always]--> [x]\n  --[no]--> reject NO\n  --[default]--> reject LATER'));
  assert.ok(refusing.some((x) => x.rule === 'no-events' && /always events are never recorded/.test(x.message)));
  const noDefault = check(parse(nav));
  assert.ok(noDefault.some((x) => x.rule === 'missing-default'), 'always is not a default');
  const hints = check(parse('event x { id }\na -> go(id)\n  --[always]--> [x { id }]\n  --[default]--> [y { id }]'), { profile: 'eventmodeling' });
  assert.ok(!hints.some((x) => x.rule === 'many-events'), 'many-events ignores always events');
});

test('US3: a scenario may list or omit always events', () => {
  const base = 'a -> go(id)\n  --[always]--> [tried { id }]\n  --[default]--> [done { id }]\n';
  for (const then of ['[tried { id: 1 }, done { id: 1 }]', '[done { id: 1 }]']) {
    const m = parse(`${base}  scenario "works" {\n    when go(1)\n    then ${then}\n  }\n`);
    assert.ok(!check(m, { profile: 'eventmodeling' }).some((x) => x.rule === 'scenario-then-mismatch'), then);
  }
});

test('US4: the board, diagrams and outputs show always events', () => {
  const m = parse(nav);
  const events = [...buildBoard(m).nodes.values()].filter((n) => n.kind === 'event' && n.label === 'navigation-attempted');
  assert.equal(events.length, 1);
  assert.equal(events[0].sub, 'always');
  assert.ok(render(m, 'dataflow', 'mermaid').includes('navigation-attempted'));
  const file = path.join(require('node:os').tmpdir(), `always-${process.pid}.dsl`);
  fs.writeFileSync(file, nav);
  try {
    const r = spawnSync(process.execPath, [path.join(root, 'bin', 'eventline-axi'), 'commands', file], { encoding: 'utf8' });
    assert.match(r.stdout, /navigation-attempted/);
  } finally { fs.unlinkSync(file); }
});

test('US4: both highlighters color always like default', () => {
  assert.match(read('site/playground.js'), /\\b\(\?:default\|always\|reject\)\\b/);
  const clause = JSON.parse(read('../../docs-site/src/code/eventline.tmLanguage.json')).repository.clause.match;
  assert.ok(new RegExp(clause).test('always') && new RegExp(clause).test('default'));
});
