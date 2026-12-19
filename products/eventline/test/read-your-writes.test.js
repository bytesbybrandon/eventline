'use strict';

/* Read-your-own-writes with positions (issue #88, specs/023-read-your-writes). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, ParseError, check, render, responseOf } = require('../lib');
const Model = require('../lib/model');
const { buildBoard } = require('../lib/diagram/board');

const ROOT = path.join(__dirname, '..');
const DECL = 'actor user\nevent swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)\nevent pair-matched { swiperId, targetId }';
const ON = 'swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today';
const ACCEPT = '@accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")';
const RET = '@returns(Match { swiperId, targetId } from pair-matched | swiped-right)';
const SWIPE = (ann) => `${DECL}\nuser -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)\n  ${ann}\n  @trigger(type=endpoint, name="SwipeApi", route="POST /swipes")\n  ${ACCEPT}\n  on [${ON}]\n  --[count(today) >= 100]--> reject DAILY_LIMIT\n  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]\n  --[default]--> [swiped-right { swiperId, targetId }]\n`;
const MATCHES = (awaits = '@awaits(swipeRight)', sources = 'pair-matched*(swiperId)') => `readmodel Matches(swiperId) = [${sources}] => { targetId } @query(returns=list)\n  ${awaits}\n  @trigger(type=endpoint, name="MatchesApi", route="GET /matches")\n`;
const DATING = SWIPE(`${RET} @position`) + MATCHES();
const CMD = (ann, branches) => `actor user\nuser -> go(a, b) ${ann}\n${branches}\n`;
const VIEW = (ann) => `readmodel V(a) = [a-done*(a)] => { a } ${ann}\n`;

const cmdOf = (text, i = 0) => parse(text).commands[i];
const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);
const found = (text, rule) => check(parse(text)).filter((f) => f.rule === rule);
const boardNotes = (text, id) => buildBoard(parse(text)).nodes.find((n) => n.id === id).notes;
const bin = path.join(ROOT, 'bin', 'eventline-axi');
const cli = (text, ...args) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ryw-'));
  const file = path.join(dir, 'm.eventline');
  fs.writeFileSync(file, text);
  return spawnSync(process.execPath, [bin, args[0], file, ...args.slice(1)], { encoding: 'utf8' }).stdout;
};

test('foundational: recordedEvents and returnsPosition', () => {
  const live = cmdOf(CMD('@position', '  --[x]--> reject NO\n  --[always]--> [a-tried]\n  --[default]--> [a-done]'));
  assert.deepEqual([...Model.recordedEvents(live)].sort(), ['a-done', 'a-tried']);
  assert.equal(Model.returnsPosition(live), true);
  const refusing = cmdOf(CMD('@position', '  --[x]--> reject NO\n  --[always]--> [a-tried]\n  --[default]--> reject ALSO'));
  assert.equal(Model.recordedEvents(refusing).size, 0);
  assert.equal(Model.returnsPosition(refusing), false);
  assert.equal(Model.returnsPosition(cmdOf(CMD('', '  --[default]--> [a-done]'))), false);
  const empty = cmdOf(CMD('@position', '  --[default]--> []'));
  assert.equal(Model.returnsPosition(empty), false);
});

test('US1: @position parses to position: true, out of annotations', () => {
  const c = cmdOf(DATING);
  assert.equal(c.position, true);
  assert.ok(!('position' in c.annotations));
  assert.equal(JSON.parse(cli(DATING, 'parse', '-f', 'json')).commands[0].position, true);
  assert.ok(!('position' in cmdOf(SWIPE(RET))));
  const alone = cmdOf(CMD('@position', '  --[default]--> [a-done]'));
  assert.equal(alone.position, true);
  assert.ok(!('returns' in alone));
  assert.ok('position' in parse(VIEW('@position')).views[0].annotations);
});

test('US1: malformed @position is a parse error on the command line', () => {
  for (const ann of ['@position()', '@position(x)', '@position @position']) fails(CMD(ann, '  --[default]--> [a-done]'), 2, /@position/);
});

test('US2: @awaits parses to a list of names, out of annotations', () => {
  const v = parse(DATING).views[0];
  assert.deepEqual(v.awaits, ['swipeRight']);
  assert.ok(!('awaits' in v.annotations));
  assert.deepEqual(parse(VIEW('@awaits(swipeRight, likeProfile)')).views[0].awaits, ['swipeRight', 'likeProfile']);
  assert.deepEqual(JSON.parse(cli(DATING, 'parse', '-f', 'json')).views[0].awaits, ['swipeRight']);
  assert.ok(!('awaits' in parse(VIEW('')).views[0]));
  assert.ok('awaits' in cmdOf(CMD('@awaits(x)', '  --[default]--> [a-done]')).annotations);
});

test('US2: malformed @awaits is a parse error on the read model line', () => {
  const bad = ['@awaits', '@awaits()', '@awaits(a, )', '@awaits("a")', '@awaits(k=v)', '@awaits(a b)', '@awaits(a, a)', '@awaits(a) @awaits(b)'];
  for (const ann of bad) fails(`actor user\n${VIEW(ann)}`, 2, /@awaits/);
});

test('FR-014: responseOf adds the position on recording branches', () => {
  const c = cmdOf(DATING);
  const [refuse, match, dflt] = c.branches;
  assert.deepEqual(responseOf(c, refuse), { reject: 'DAILY_LIMIT' });
  const m = responseOf(c, match);
  assert.equal(m.alternative.shape, 'Match');
  assert.equal(m.position, true);
  assert.deepEqual({ ...responseOf(c, dflt), emission: undefined }, { alternative: { event: 'swiped-right' }, emission: undefined, position: true });
  const alone = cmdOf(CMD('@position', '  --[x]--> []\n  --[default]--> [a-done]'));
  assert.equal(responseOf(alone, alone.branches[0]), null);
  assert.deepEqual(responseOf(alone, alone.branches[1]), { position: true });
  const viaAlways = cmdOf(CMD('@position', '  --[always]--> [a-tried]\n  --[x]--> []\n  --[default]--> [a-done]'));
  assert.deepEqual(responseOf(viaAlways, viaAlways.branches[0]), { position: true });
  const plain = cmdOf(SWIPE(RET));
  assert.ok(!('position' in responseOf(plain, plain.branches[1])));
  assert.equal(responseOf(cmdOf(CMD('', '  --[default]--> [a-done]')), cmdOf(CMD('', '  --[default]--> [a-done]')).branches[0]), null);
});

test('US3: unknown-await for an unknown name, no @position, or a command that never records', () => {
  const unknown = found(SWIPE(`${RET} @position`) + MATCHES('@awaits(likeProfile)'), 'unknown-await');
  assert.equal(unknown.length, 1);
  assert.equal(unknown[0].severity, 'error');
  assert.equal(unknown[0].line, parse(DATING).views[0].line);
  assert.match(unknown[0].message, /likeProfile/);
  assert.match(unknown[0].message, /no command/);
  const noPos = found(SWIPE(RET) + MATCHES(), 'unknown-await');
  assert.equal(noPos.length, 1);
  assert.match(noPos[0].message, /swipeRight.*no position/);
  const refusing = `actor user\nuser -> swipeRight(a) @position\n  --[x]--> reject NO\n  --[default]--> reject ALSO\n${MATCHES()}`;
  const r = found(refusing, 'unknown-await');
  assert.equal(r.length, 1);
  assert.match(r[0].message, /can record nothing/);
  assert.equal(found(refusing, 'unrelated-await').length, 0);
});

test('US3: unrelated-await when the read model folds none of the command events', () => {
  const text = SWIPE(`${RET} @position`) + MATCHES('@awaits(swipeRight)', 'profile-viewed*(swiperId)');
  const u = found(text, 'unrelated-await');
  assert.equal(u.length, 1);
  assert.equal(u[0].severity, 'warn');
  assert.match(u[0].message, /swipeRight/);
  assert.match(u[0].message, /Matches/);
  assert.match(u[0].message, /profile-viewed/);
  assert.equal(found(text, 'unknown-await').length, 0);
});

test('US3: a name covers every line and actor of that command', () => {
  const text = `actor user\nactor admin\nuser -> go(a)\n  --[default]--> [a-done]\nadmin -> go(a) @position\n  --[default]--> [b-done]\nreadmodel V(a) = [a-done*(a)] => { a } @awaits(go)\n`;
  assert.equal(found(text, 'unknown-await').length, 0);
  assert.equal(found(text, 'unrelated-await').length, 0);
});

test('US3: the dating model validates with only the accepted guard-outside-append finding', () => {
  const f = check(parse(DATING));
  assert.deepEqual(f.map((x) => x.rule), ['guard-outside-append']);
  assert.ok(f[0].accepted);
});

test('US4: responseText and the board notes', () => {
  assert.equal(Model.responseText(cmdOf(DATING)), 'Match | swiped-right + position');
  assert.equal(Model.responseText(cmdOf(SWIPE(RET))), 'Match | swiped-right');
  assert.equal(Model.responseText(cmdOf(CMD('@position', '  --[default]--> [a-done]'))), 'position');
  assert.equal(Model.responseText(cmdOf(CMD('', '  --[default]--> [a-done]'))), '');
  assert.equal(boardNotes(DATING, 'cmd:swipeRight').at(-1), 'returns Match | swiped-right + position');
  assert.equal(boardNotes(CMD('@position', '  --[default]--> [a-done]'), 'cmd:go').at(-1), 'returns position');
  const long = boardNotes(CMD('@returns(alpha-recorded | bravo-recorded | charlie-recorded) @position', '  --[x]--> [alpha-recorded]\n  --[y]--> [bravo-recorded]\n  --[default]--> [charlie-recorded]'), 'cmd:go');
  assert.equal(long.at(-1), 'returns alpha-recorded | bravo-recorded | charl… + position');
  assert.equal(boardNotes(CMD('@position', '  --[default]--> reject NO'), 'cmd:go').at(-1), 'returns position');
  const view = boardNotes(DATING, 'view:Matches');
  assert.equal(view.at(-1), 'awaits swipeRight');
  assert.ok(view.some((n) => n.startsWith('read in')));
});

test('US4: commands and triggers show the position and the awaits column', () => {
  const trig = JSON.parse(cli(DATING, 'triggers', '-f', 'json'));
  assert.deepEqual(trig.map((r) => r.returns), ['Match | swiped-right + position', '']);
  assert.deepEqual(trig.map((r) => r.awaits), ['', 'swipeRight']);
  assert.equal(Object.keys(trig[0]).at(-1), 'awaits');
  assert.match(cli(DATING, 'triggers'), /\{trigger,part,type,route,actor,reaches,returns,awaits\}/);
  assert.match(cli(DATING, 'triggers', '-f', 'text'), /awaits/);
  assert.deepEqual(JSON.parse(cli(DATING, 'commands', '-f', 'json')).map((r) => r.returns), ['Match | swiped-right + position']);
  const alone = CMD('@position @trigger(type=endpoint, name="Go", route="POST /go")', '  --[default]--> [a-done]');
  assert.deepEqual(JSON.parse(cli(alone, 'commands', '-f', 'json')).map((r) => r.returns), ['position']);
  assert.deepEqual(JSON.parse(cli(alone, 'triggers', '-f', 'json')).map((r) => r.returns), ['position']);
  assert.ok(!/awaits/.test(cli(alone, 'triggers')));
  const plain = SWIPE('') + MATCHES('');
  assert.ok(!/returns|awaits/.test(cli(plain, 'triggers')));
  assert.ok(!/returns/.test(cli(plain, 'commands', '-f', 'json')));
});

test('FR-010: models with neither annotation draw and check as before', () => {
  const plain = SWIPE('') + MATCHES('');
  assert.ok(!boardNotes(plain, 'view:Matches').some((n) => n.startsWith('awaits')));
  // the models from before this syntax; the consistency examples use it on purpose
  for (const f of ['billing.dsl', 'payment-webhook.dsl', 'rate-limiter.dsl', 'twitter-pure.dsl']) {
    const m = parse(fs.readFileSync(path.join(ROOT, 'examples', f), 'utf8'));
    assert.ok(!m.commands.some((c) => c.position), f);
    assert.ok(!m.views.some((v) => v.awaits), f);
    assert.ok(!check(m).some((x) => /await/.test(x.rule)), f);
    assert.ok(render(m, 'eventmodel'));
  }
});

test('US5: the docs explain read your own writes', () => {
  const lang = fs.readFileSync(path.join(ROOT, 'docs', 'LANGUAGE.md'), 'utf8');
  const at = lang.indexOf('#### Read your own writes');
  assert.ok(at > lang.indexOf('#### Responses'));
  const part = lang.slice(at, lang.indexOf('---', at));
  for (const t of ['@position', '@awaits', '@strong', 'unknown-await', 'unrelated-await', '```eventline']) assert.ok(part.includes(t), t);
  assert.match(lang, /position\s+=\s+"@position"/);
  assert.match(lang, /awaits\s+=\s+"@awaits\("/);
  const glossary = fs.readFileSync(path.join(ROOT, 'docs', 'GLOSSARY.md'), 'utf8');
  assert.match(glossary, /### Position/);
  assert.match(glossary, /position wait/);
  assert.match(fs.readFileSync(path.join(ROOT, 'docs', 'EVENT-MODELING.md'), 'utf8'), /@awaits/);
  assert.match(fs.readFileSync(path.join(ROOT, 'EVENTLINE-AXI.md'), 'utf8'), /`awaits` column/);
});

test('FR-012: the highlighter colors @position and @awaits as annotations', () => {
  const TOKEN = new Function(`return ${fs.readFileSync(path.join(ROOT, 'site', 'playground.js'), 'utf8').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  assert.deepEqual('go(a) @position @awaits(go, stop)'.match(TOKEN).filter((t) => /^[@#]/.test(t)), ['@position', '@awaits']);
});
