'use strict';

/* @split(refuse|accept) and split-guard: what a write does when regions lose contact (issue #126, specs/029-split-choice). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, check, render } = require('../lib');

const bin = path.join(__dirname, '..', 'bin', 'eventline-axi');
const cli = (src, ...args) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'split-')), 'm.dsl');
  fs.writeFileSync(file, src);
  return spawnSync(process.execPath, [bin, ...args, file], { encoding: 'utf8' }).stdout;
};
// findings of one rule only: other core rules may be added beside it
const guard = (src) => check(parse(src)).filter((f) => f.rule === 'split-guard');
const FORM = 'Write the split choice once as @split(refuse) or @split(accept)';

const SYSTEM = (regions = 'eu, us') => (regions === null ? '' : `system Accounts {\n  region: ${regions}\n}\n`);
const USERNAME = ({ split = '@split(accept)', regions, boundary = '', command = '' } = {}) => `${SYSTEM(regions)}actor user
event username-claimed { username, userId }
boundary Username(username) ${split}${boundary}

user -> claimUsername(username, userId) in Username(username)${command}
  on [username-claimed*(username)]
  --[count(username-claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
`;
const SWIPE = (ann = '@split(accept)') => `${SYSTEM()}actor user
event swiped-right { swiperId, targetId } @tags(swiper: swiperId)

user -> swipeRight(swiperId, targetId) @append(#swiper) ${ann}
  on [swiped-right*(#swiper: swiperId, window: 1d) as today]
  --[count(today) >= 100]--> reject DAILY_LIMIT
  --[default]--> [swiped-right { swiperId, targetId }]
`;

test('a boundary and a boundary-less command carry split, taken out of annotations', () => {
  const b = parse(USERNAME({ split: '@split(refuse)' })).boundaries[0];
  assert.equal(b.split, 'refuse');
  assert.ok(!('split' in b.annotations));
  const c = parse(SWIPE()).commands[0];
  assert.equal(c.split, 'accept');
  assert.ok(!('split' in c.annotations));
});

test('without @split there is no split key, in the model or its JSON', () => {
  const m = parse(USERNAME({ split: '' }));
  assert.ok(!('split' in m.boundaries[0]) && !('split' in m.commands[0]));
  assert.ok(!JSON.stringify(m).includes('split'));
});

test('every bad form of @split is a parse error with the form message', () => {
  for (const bad of ['@split', '@split<accept>', '@split()', '@split(maybe)', '@split(mode=accept)', '@split(refuse, accept)', '@split("accept")']) {
    assert.throws(() => parse(USERNAME({ split: bad })), (e) => e.message.includes(FORM) && !e.message.includes('more than once'), bad);
    assert.throws(() => parse(SWIPE(bad)), (e) => e.message.includes(FORM), `command ${bad}`);
  }
  assert.throws(() => parse(USERNAME({ split: '@split(accept) @split(refuse)' })), (e) => e.message.includes(`${FORM}; @split is written more than once`));
});

test('@split on a command with a boundary is a placement error, even when its value is invalid', () => {
  for (const ann of [' @split(accept)', ' @split(maybe)', ' @split']) {
    assert.throws(() => parse(USERNAME({ split: '', command: ann })), (e) => e.message.includes('Command "claimUsername" writes in boundary Username; state @split on boundary Username instead'), ann);
  }
});

test('@split on a read model stays a free annotation', () => {
  const v = parse(`event e { id }\nreadmodel R(id) = [e*(id)] => { n } @split(whatever)\n`).views[0];
  assert.ok('split' in v.annotations && !('split' in v));
});

test('split-guard: one finding with accept in two regions, none with refuse', () => {
  const found = guard(USERNAME());
  assert.equal(found.length, 1);
  assert.equal(found[0].severity, 'warn');
  assert.match(found[0].message, /Command "user -> claimUsername" rejects TAKEN on "count\(username-claimed\) > 0" from "username-claimed", but boundary Username accepts writes during a split across 2 regions/);
  assert.match(found[0].message, /State @split\(refuse\), keep the scope in one region with @cost\(regions=1\), or accept the finding with a reason\./);
  assert.deepEqual(guard(USERNAME({ split: '@split(refuse)' })), []);
});

test('split-guard: quiet with @cost(regions=1), one region, no system, or no statement', () => {
  assert.deepEqual(guard(USERNAME({ boundary: ' @cost(regions=1)' })), []);
  assert.deepEqual(guard(USERNAME({ regions: 'eu' })), []);
  assert.deepEqual(guard(USERNAME({ regions: null })), []);
  assert.deepEqual(guard(USERNAME({ split: '' })), []);
  assert.equal(guard(USERNAME({ boundary: ' @cost(regions=2)', regions: 'eu, us, ap' })).length, 1);
});

test('split-guard: @accept marks the finding with its reason', () => {
  const src = USERNAME({ command: ' @accept(rule="split-guard", reason="names are reconciled after a split")' });
  const found = check(parse(src)).filter((f) => f.rule === 'split-guard' || f.rule === 'accept-unused');
  assert.equal(found.length, 1);
  assert.deepEqual(found[0].accepted, { reason: 'names are reconciled after a split' });
});

test('split-guard: a boundary-less command states its own choice and region count', () => {
  const found = guard(SWIPE());
  assert.equal(found.length, 1);
  assert.match(found[0].message, /rejects DAILY_LIMIT on "count\(today\) >= 100" from "today", but the command accepts writes during a split across 2 regions/);
  assert.deepEqual(guard(SWIPE('@split(accept) @cost(regions=1)')), []);
  assert.deepEqual(guard(SWIPE('@split(refuse)')), []);
});

test('split-guard: a from [...] read model counts as read history; a parameter guard does not', () => {
  const view = `${SYSTEM()}actor user
event username-claimed { username, userId }
readmodel Usernames(username) = [username-claimed*(username)] => { taken } @update(inline)
boundary Username(username) @split(accept)

user -> claimUsername(username, userId) in Username(username)
  from [Usernames(username) as names]
  --[names.taken]--> reject TAKEN
  --[userId == ""]--> reject NO_USER
  --[default]--> [username-claimed { username, userId }]
`;
  const found = guard(view);
  assert.equal(found.length, 1);
  assert.match(found[0].message, /on "names.taken" from "names"/);
  assert.deepEqual(guard(view.replace('--[names.taken]--> reject TAKEN\n', '')), []);
});

test('split-guard: one finding per command, naming its first history guard', () => {
  const src = USERNAME().replace('  --[default]', '  --[count(username-claimed) > 5]--> reject TOO_MANY\n  --[default]');
  const found = guard(src);
  assert.equal(found.length, 1);
  assert.match(found[0].message, /rejects TAKEN/);
});

test('split-guard: a boundary is declared once per scope (#51), so the accepting declaration is the one the command binds', () => {
  assert.throws(() => parse(USERNAME({ split: '' }).replace('boundary Username(username) \n', 'boundary Username(username)\nboundary Username(username) @split(accept)\n')), /boundary Username is defined twice/);
  assert.equal(guard(USERNAME()).length, 1);
});

test('the boundaries listing without @split is byte for byte unchanged', () => {
  const src = `${SYSTEM()}actor user
event username-claimed { username, userId }
boundary Username(username) @partition(shardKey="username") @cost(regions=2)
boundary Ledger(accountId)

user -> claimUsername(username, userId) in Username(username)
  on [username-claimed*(username)]
  --[count(username-claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username, userId }]
`;
  assert.equal(cli(src, 'boundaries'), 'boundaries[2]{name,params,shardKey,annotations}:\n  Username,username,username,"partition,cost"\n  Ledger,accountId,,\n\n');
  assert.deepEqual(JSON.parse(cli(src, 'boundaries', '-f', 'json')), [
    { name: 'Username', params: 'username', shardKey: 'username', annotations: 'partition,cost' },
    { name: 'Ledger', params: 'accountId', shardKey: '', annotations: '' },
  ]);
  assert.equal(cli(src, 'commands'), 'commands[1]{actor,kind,name,params,reads,emits}:\n  user,actor,claimUsername,"username,userId",,username-claimed\n\n');
});

test('the boundaries listing adds split after shardKey when a boundary states it', () => {
  const src = USERNAME({ split: '@split(refuse) @cost(regions=2)' }).replace('boundary Username', 'boundary Ledger(accountId)\nboundary Username');
  assert.equal(cli(src, 'boundaries'), 'boundaries[2]{name,params,shardKey,split,annotations}:\n  Ledger,accountId,,,\n  Username,username,,refuse,cost\n\n');
});

test('the commands listing adds split last when a command states it', () => {
  assert.equal(cli(SWIPE('@split(refuse)'), 'commands'), 'commands[1]{actor,kind,name,params,reads,emits,split}:\n  user,actor,swipeRight,"swiperId,targetId",,swiped-right,refuse\n\n');
});

test('the deployment caption ends with the stated choice, after any shard count', () => {
  const sub = (src) => render(parse(src), 'deployment').match(/>([^<]*cut off)</)[1];
  assert.equal(sub(USERNAME({ split: '@split(refuse) @partition(shardKey="username")' })), 'by username · in 2 regions · refuses writes when cut off');
  assert.equal(sub(USERNAME({ boundary: ' @cost(shardFanout=100)' })), '100 shards · in 2 regions · accepts writes when cut off');
  assert.equal(sub(USERNAME({ split: '@split(refuse)', regions: 'eu' })), 'this region only · refuses writes when cut off');
  assert.ok(!render(parse(USERNAME({ split: '' })), 'deployment').includes('cut off'));
});
