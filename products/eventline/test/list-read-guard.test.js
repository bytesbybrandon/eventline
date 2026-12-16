'use strict';

/* list-read-guard: a guard reads a field off a list or page read model (issue #129, specs/030-list-read-guard). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check } = require('../lib');

const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];
// Only this rule's findings: other rules may land beside it.
const list = (src, profile) => check(parse(src), { profile }).filter((f) => f.rule === 'list-read-guard');

const MATCHES = ({ query = '@query(returns=list)', read = 'Matches(swiperId) as m', guard = 'm.targetId != targetId', extra = '' } = {}) => `actor user
event pair-matched { swiperId, targetId }
event message-sent { swiperId, targetId, text }
readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } ${query}
user -> message(swiperId, targetId, text)${extra}
  from [${read}]
  --[${guard}]--> reject NOT_MATCHED
  --[default]--> [message-sent { swiperId, targetId, text }]
`;

test('US1: a field read off a list read warns once on the command line, naming command, read model, size and guard', () => {
  for (const profile of PROFILES) {
    const f = list(MATCHES(), profile);
    assert.equal(f.length, 1, profile);
    assert.equal(f[0].severity, 'warn');
    assert.equal(f[0].category, 'references');
    assert.equal(f[0].line, 5);
    for (const part of ['"user -> message"', '"m.targetId != targetId"', '"Matches"', 'a list of rows', 'count(m)', 'a one read model keyed by both values', '* fact in on [...]']) assert.ok(f[0].message.includes(part), `${profile}: ${part} in ${f[0].message}`);
  }
});

test('US1: a page read names page, and an unaliased read counts by name', () => {
  const page = list(MATCHES({ query: '@query(returns=page)' }));
  assert.equal(page.length, 1);
  assert.match(page[0].message, /a page of rows/);
  assert.equal(list(MATCHES({ read: 'Matches(swiperId)', guard: 'Matches.targetId != targetId' })).length, 1);
});

test('US1: several guards give one finding naming the first; one guard over two list reads warns for each', () => {
  const several = MATCHES({ guard: 'm.targetId == swiperId' }).replace('  --[default]', '  --[m.targetId != targetId]--> reject OTHER\n  --[default]');
  const f = list(several);
  assert.equal(f.length, 1);
  assert.ok(f[0].message.includes('"m.targetId == swiperId"'));
  const two = `readmodel A(id) = [e*(id)] => { x } @query(returns=list)\nreadmodel B(id) = [e*(id)] => { y } @query(returns=page)\nu -> go(id)\n  from [A(id) as a, B(id) as b]\n  --[a.x > b.y]--> reject NO\n  --[default]--> [e { id }]\n`;
  assert.deepEqual(list(two).map((x) => /"(A|B)"/.exec(x.message)[1]).sort(), ['A', 'B']);
});

test('US1: the finding follows the read\'s lagging-guard finding, and @accept accepts it', () => {
  const all = check(parse(MATCHES()), { profile: 'core' }).map((f) => f.rule);
  assert.ok(all.includes('lagging-guard'), 'both rules fire');
  assert.ok(all.indexOf('lagging-guard') < all.indexOf('list-read-guard'));
  const f = list(MATCHES({ extra: ' @accept(rule="list-read-guard", reason="One row per key in practice")' }));
  assert.equal(f.length, 1);
  assert.ok(f[0].accepted);
});

test('US2: a one read, or a read model with no @query, stays quiet', () => {
  assert.equal(list(MATCHES({ query: '@query(returns=one)' })).length, 0);
  assert.equal(list(MATCHES({ query: '' })).length, 0);
});

test('US2: default, always, a longer word and a policy never count', () => {
  const always = `readmodel A(id) = [e*(id)] => { x } @query(returns=list)\nu -> go(id)\n  from [A(id) as a]\n  --[always]--> [e { id, x: a.x }]\n  --[default]--> [f { id }]\n`;
  assert.equal(list(always).length, 0);
  for (const guard of ['mm.targetId != targetId', 'room.targetId != targetId', 'my-m.targetId > 1']) assert.equal(list(MATCHES({ guard })).length, 0, guard);
  const policy = `readmodel A(id) = [e*(id)] => { x } @query(returns=list)\nu -> go(id)\n  --[default]--> [e { id }]\ne { id }\n  from [A(id) as a]\n  --[a.x > 1]--> w -> go(id)\nfrom [A(id) as b]\n  --[b.x > 1]--> w -> go(id)\n`;
  assert.equal(list(policy).length, 0);
});

test('US2: no shipped example and no docs code block, other than a counterexample, gives a list-read-guard finding', () => {
  const root = path.join(__dirname, '..');
  const texts = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(root, 'examples', f), 'utf8')]);
  for (const f of fs.readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md'))) {
    for (const m of fs.readFileSync(path.join(root, 'docs', f), 'utf8').matchAll(/```(?:text|eventline)\n([\s\S]*?)```/g)) texts.push([f, m[1]]);
  }
  const hits = [];
  for (const [name, src] of texts) {
    if (/^\s*\/\/ counterexample\b/.test(src)) continue; // a counterexample is meant to warn
    let model;
    try { model = parse(src); } catch { continue; }
    for (const profile of PROFILES) for (const f of check(model, { profile }).filter((x) => x.rule === 'list-read-guard')) hits.push(`${name} ${profile}: ${f.message}`);
  }
  assert.deepEqual(hits, []);
});

test('US3: whole-set forms and a bare alias stay quiet', () => {
  for (const guard of ['count(m) > 0', 'liked(m, targetId)', 'm == targetId', 'm != null']) assert.equal(list(MATCHES({ guard })).length, 0, guard);
});
