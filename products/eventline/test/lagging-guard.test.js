'use strict';

/* lagging-guard: a rule guarded only by a read model value that may lag (issue #89, specs/008-lagging-guard). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check } = require('../lib');

const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];
const rules = (src, rule, profile) => check(parse(src), { profile }).filter((f) => f.rule === rule);
const lag = (src, profile) => rules(src, 'lagging-guard', profile);

const USERNAMES = (read, extra = '') => `readmodel Usernames(username) = [username-claimed*(username)] => { taken }
User -> claimUsername(username, userId)${extra}
  from [${read}]
  --[names.taken]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
`;
const DEDUP = `readmodel Seen(stripeEventId) = [charge-captured*(stripeEventId)] => { seen }
stripe-webhook -> ingest(stripeEventId, amount)
  from [Seen(stripeEventId) @fresh<24h> as dedup]
  --[dedup.seen == true]--> [charge-ignored { stripeEventId }]
  --[default]--> [charge-captured { stripeEventId, amount }]
`;

test('US1: a guard on a lagging read warns once on the command line, naming command, read model and guard', () => {
  for (const [src, model, guard] of [[USERNAMES('Usernames(username) as names'), 'Usernames', 'names.taken'], [DEDUP, 'Seen', 'dedup.seen == true']]) {
    for (const profile of PROFILES) {
      const f = lag(src, profile);
      assert.equal(f.length, 1, profile);
      assert.equal(f[0].severity, 'warn');
      assert.equal(f[0].subject.line, parse(src).commands[0].line);
      for (const s of [model, guard, '*', 'count(', '@strong']) assert.ok(f[0].message.includes(s), `${s} in ${f[0].message}`);
    }
  }
});

test('US1: @fresh and @eventual warn, @strong does not', () => {
  assert.equal(lag(USERNAMES('Usernames(username) @fresh<10s> as names')).length, 1);
  assert.equal(lag(USERNAMES('Usernames(username) @eventual as names')).length, 1);
  assert.equal(lag(USERNAMES('Usernames(username) @strong as names')).length, 0);
});

test('US1: an unaliased read counts by name, but not inside a longer hyphenated word', () => {
  const src = (g) => `readmodel Quota(id) = [hit*(id)] => { left }\nu -> go(id)\n  from [Quota(id)]\n  --[${g}]--> reject NO\n  --[default]--> [hit { id }]\n`;
  assert.equal(lag(src('Quota.left == 0')).length, 1);
  assert.equal(lag(src('Quota-left == 0')).length, 0);
});

test('US1: one guard using two reads warns for each; default and always never count; policies never warn', () => {
  const two = `readmodel A(id) = [e*(id)] => { x }\nreadmodel B(id) = [e*(id)] => { y }\nu -> go(id)\n  from [A(id) as a, B(id) as b]\n  --[a.x > b.y]--> reject NO\n  --[default]--> [e { id }]\n`;
  assert.deepEqual(lag(two).map((f) => /"(A|B)"/.exec(f.message)[1]).sort(), ['A', 'B']);
  const quiet = `readmodel A(id) = [e*(id)] => { x }\nu -> go(id)\n  from [A(id) as a]\n  --[always]--> [e { id, x: a.x }]\n  --[default]--> [f { id }]\n`;
  assert.equal(lag(quiet).length, 0);
  const policy = `readmodel A(id) = [e*(id)] => { x }\nu -> go(id)\n  --[default]--> [e { id }]\ne { id }\n  from [A(id) as a]\n  --[a.x > 1]--> w -> go(id)\n`;
  assert.equal(lag(policy).length, 0);
});

test('US2: reference data is quiet, but one guard without an event still warns', () => {
  const tier = (g2) => `readmodel Tier(userId) = [tier-set*(userId)] => { limit }\nuser -> call(userId)\n  on [request-logged*(userId, window: 60s) as recent]\n  from [Tier(userId) as tier]\n  --[count(request-logged) >= tier.limit]--> reject LIMIT\n  --[${g2}]--> reject ALIAS\n  --[default]--> [request-logged { userId }]\n`;
  assert.equal(lag(tier('count(recent) > tier.limit * 2')).length, 0, 'event by name and by alias');
  assert.equal(lag(tier('tier.limit == 0')).length, 1, 'every using guard must name an event');
  const fields = `readmodel Price(id) = [priced*(id)] => { amount }\nu -> buy(id)\n  from [Price(id) as price]\n  --[default]--> [bought { id, amount: price.amount }]\n`;
  assert.equal(lag(fields).length, 0, 'event fields only');
});

test('US2: @accept accepts lagging-guard', () => {
  const f = lag(USERNAMES('Usernames(username) as names', ' @accept(rule="lagging-guard", reason="names are reserved upstream")'));
  assert.equal(f.length, 1);
  assert.ok(f[0].accepted);
});

test('US2: no shipped example and no docs code block warns', () => {
  const root = path.join(__dirname, '..');
  const texts = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(root, 'examples', f), 'utf8')]);
  for (const f of fs.readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md'))) {
    for (const m of fs.readFileSync(path.join(root, 'docs', f), 'utf8').matchAll(/```(?:text|eventline)\n([\s\S]*?)```/g)) texts.push([f, m[1]]);
  }
  const hits = [];
  for (const [name, src] of texts) {
    let model;
    try { model = parse(src); } catch { continue; }
    for (const f of check(model, { profile: 'core' }).filter((x) => x.rule === 'lagging-guard')) hits.push(`${name}: ${f.message}`);
  }
  assert.deepEqual(hits, []);
});

test('US3: freshness is skipped for a lagging read and kept for a reference read', () => {
  const src = `readmodel A(id) = [e*(id)] => { x }\nreadmodel B(id) = [e*(id)] => { y }\nu -> go(id)\n  on [e*(id)]\n  from [A(id) as a, B(id) as b]\n  --[a.x > 1]--> reject NO\n  --[count(e) > b.y]--> reject MANY\n  --[default]--> [e { id }]\n`;
  const fresh = rules(src, 'freshness').map((f) => /"(A|B)"/.exec(f.message)[1]);
  assert.deepEqual(fresh, ['B']);
  assert.equal(lag(src).length, 1);
});
