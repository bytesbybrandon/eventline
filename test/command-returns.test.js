'use strict';

/* What a command returns to its caller (issue #87, specs/021-command-returns). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, ParseError, check, render, responseOf } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');

const ROOT = path.join(__dirname, '..');
const DECL = 'actor user\nevent swiped-right { swiperId, targetId } @tags(pair: sorted(swiperId, targetId), swiper: swiperId)\nevent pair-matched { swiperId, targetId }';
const ON = 'swiped-right*(#pair: sorted(swiperId, targetId)) as pairSwipes, swiped-right*(#swiper: swiperId, window: 1d) as today';
const ACCEPT = '@accept(rule="guard-outside-append", reason="The daily limit may overshoot by a few swipes")';
const RET = '@returns(Match { swiperId, targetId } from pair-matched | swiped-right)';
const TRIGGER = '@trigger(type=endpoint, name="SwipeApi", route="POST /swipes")';
const SWIPE = (ret) => `${DECL}\nuser -> swipeRight(swiperId, targetId) @append(#pair) @conflict(retry=3)\n  ${ret}\n  ${TRIGGER}\n  ${ACCEPT}\n  on [${ON}]\n  --[count(today) >= 100]--> reject DAILY_LIMIT\n  --[liked(pairSwipes, targetId)]--> [swiped-right { swiperId, targetId }, pair-matched { swiperId, targetId }]\n  --[default]--> [swiped-right { swiperId, targetId }]\n`;
const DATING = SWIPE(RET);
/* A small command: one actor, the given annotation and branches. */
const CMD = (ann, branches) => `actor user\nuser -> go(a, b) ${ann}\n${branches}\n`;

const cmdOf = (text, i = 0) => parse(text).commands[i];
const fails = (text, line, pattern) => assert.throws(() => parse(text), (e) => e instanceof ParseError && e.line === line && pattern.test(e.message), text);
const found = (text, rule) => check(parse(text)).filter((f) => f.rule === rule);
const notes = (text, name) => buildBoard(parse(text)).nodes.find((n) => n.id === `cmd:${name}`).notes;
const bin = path.join(ROOT, 'bin', 'eventline-axi');
const cli = (text, ...args) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'returns-'));
  const file = path.join(dir, 'm.eventline');
  fs.writeFileSync(file, text);
  return spawnSync(process.execPath, [bin, args[0], file, ...args.slice(1)], { encoding: 'utf8' }).stdout;
};

test('foundational: no @returns means no returns key, and raw annotation text stays hidden', () => {
  const m = parse(SWIPE(''));
  assert.ok(!('returns' in m.commands[0]));
  assert.ok(!/"returns"/.test(JSON.stringify(m.toJSON().commands)));
  const trig = parse(CMD('@note("hi")', '  --[default]--> [x-done]')).commands[0].annotations.note;
  assert.equal(trig.raw, '"hi"');
  assert.deepEqual(Object.keys(trig), ['_']);
  assert.equal(JSON.stringify(trig), '{"_":["hi"]}');
});

test('US1: the dating command holds its response, out of annotations', () => {
  const c = cmdOf(DATING);
  assert.deepEqual(c.returns, [{ shape: 'Match', fields: ['swiperId', 'targetId'], event: 'pair-matched' }, { event: 'swiped-right' }]);
  assert.ok(!('returns' in c.annotations));
  assert.deepEqual(JSON.parse(cli(DATING, 'parse', '-f', 'json')).commands[0].returns, c.returns);
  const rm = parse('readmodel Open(id) = [x-done*(id)] => { id } @returns(one)\n').views[0];
  assert.ok('returns' in rm.annotations);
});

test('US1: malformed @returns is a parse error on the command line', () => {
  const bad = ['@returns', '@returns()', '@returns(a | )', '@returns(a, b)', '@returns(k=v)', '@returns("a-b")', '@returns(M { a })', '@returns(M {} from e)', '@returns(M { a: x } from e)', '@returns(M { a, a } from e)', '@returns(a b)', '@returns(a) @returns(b)'];
  for (const ann of bad) fails(CMD(ann, '  --[default]--> [a-done]'), 2, /@returns/);
  fails(CMD('@returns(a, b)', '  --[default]--> [a-done]'), 2, /\|/);
});

test('US2: responseOf answers each outcome of the dating swipe', () => {
  const c = cmdOf(DATING);
  const [refuse, match, plain] = c.branches;
  assert.deepEqual(responseOf(c, refuse), { reject: 'DAILY_LIMIT' });
  const m = responseOf(c, match);
  assert.equal(m.alternative.shape, 'Match');
  assert.equal(m.emission, match.emits[1]);
  assert.equal(responseOf(c, plain).alternative.event, 'swiped-right');
  const only = cmdOf(SWIPE('@returns(pair-matched)'));
  assert.equal(responseOf(only, only.branches[2]), null);
});

test('US2: always counts on non-refusing branches only, and a branch own first recording wins', () => {
  const c = cmdOf(CMD('@returns(a-seen)', '  --[always]--> [a-seen { a }]\n  --[x]--> reject NO\n  --[y]--> [a-seen { b }, a-seen { a, b }]\n  --[default]--> [b-done]'));
  assert.deepEqual(responseOf(c, c.branches[0]), { reject: 'NO' });
  assert.equal(responseOf(c, c.branches[1]).emission, c.branches[1].emits[0]);
  assert.equal(responseOf(c, c.branches[2]).emission, c.always.emits[0]);
});

test('US3: unknown-return reports an event the line does not record', () => {
  const f = found(SWIPE('@returns(match-created)'), 'unknown-return');
  assert.equal(f.length, 1);
  assert.equal(f[0].severity, 'error');
  assert.match(f[0].message, /match-created/);
  assert.match(f[0].message, /swiped-right, pair-matched/);
  const shape = SWIPE('@returns(Match { swiperId } from match-created)');
  assert.equal(found(shape, 'unknown-return').length, 1);
  assert.equal(found(shape, 'unsourced-return-field').length, 0);
});

test('US3: always counts unless every branch refuses', () => {
  assert.equal(found(CMD('@returns(a-seen)', '  --[always]--> [a-seen { a }]\n  --[x]--> reject NO\n  --[default]--> [b-done]'), 'unknown-return').length, 0);
  const all = found(CMD('@returns(a-seen | b-done)', '  --[always]--> [a-seen { a }]\n  --[x]--> reject NO\n  --[default]--> reject NEVER'), 'unknown-return');
  assert.equal(all.length, 2);
  assert.match(all[0].message, /records nothing/);
});

test('US3: each command line is checked on its own branches', () => {
  const text = 'actor user\nuser -> go(a) @returns(b-done)\n  --[default]--> [a-done]\nuser -> go(a)\n  --[x]--> [b-done]\n';
  const f = found(text, 'unknown-return');
  assert.equal(f.length, 1);
  assert.equal(f[0].line, 2);
});

test('US3: unsourced-return-field reports a field a returning branch lacks', () => {
  const text = CMD('@returns(M { a, c } from a-seen)', '  --[x]--> [a-seen { a, c }]\n  --[y]--> [a-seen { a }]\n  --[default]--> [b-done]');
  const f = found(text, 'unsourced-return-field');
  assert.equal(f.length, 1);
  assert.equal(f[0].severity, 'warn');
  assert.match(f[0].message, /"c".*"M".*"a-seen".*y/);
  const declared = 'event a-seen { a, c }\n' + CMD('@returns(M { a, c } from a-seen)', '  --[default]--> [a-seen]');
  assert.equal(found(declared, 'unsourced-return-field').length, 0);
  const undeclared = CMD('@returns(M { a } from a-seen)', '  --[default]--> [a-seen]');
  assert.match(found(undeclared, 'unsourced-return-field')[0].message, /default/);
  const computed = CMD('@returns(M { at } from a-seen)', '  --[default]--> [a-seen { a, at: clock.wall() }]');
  assert.equal(found(computed, 'unsourced-return-field').length, 0);
});

test('US3: the dating model validates with only the accepted guard-outside-append finding', () => {
  const f = check(parse(DATING));
  assert.deepEqual(f.map((x) => x.rule), ['guard-outside-append']);
  assert.ok(f[0].accepted);
});

test('US4: the board notes the response after the append note, clipped like rejects', () => {
  const n = notes(DATING, 'swipeRight');
  assert.deepEqual(n.slice(-2), ['append #pair; retry 3', 'returns Match | swiped-right']);
  const long = notes(CMD('@returns(alpha-recorded | bravo-recorded | charlie-recorded)', '  --[x]--> [alpha-recorded]\n  --[y]--> [bravo-recorded]\n  --[default]--> [charlie-recorded]'), 'go');
  assert.equal(long.at(-1), 'returns alpha-recorded | bravo-recorded | charl…');
  const twice = 'actor user\nuser -> go(a) @returns(a-done)\n  --[default]--> [a-done]\nuser -> go(a) @returns(b-done)\n  --[x]--> [b-done]\nuser -> go(a) @returns(a-done)\n  --[y]--> [a-done]\n';
  assert.deepEqual(notes(twice, 'go').filter((x) => x.startsWith('returns')), ['returns a-done', 'returns b-done']);
});

test('US4: triggers and commands gain a returns column only when a command declares one', () => {
  const text = `${DATING}readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @trigger(type=ui, name="Inbox")\nuser -> unmatch(swiperId, targetId)\n  @trigger(type=endpoint, name="Unmatch", route="DELETE /matches")\n  --[default]--> [pair-unmatched { swiperId, targetId }]\n`;
  const trig = JSON.parse(cli(text, 'triggers', '-f', 'json'));
  assert.deepEqual(trig.map((r) => r.returns), ['Match | swiped-right', '', '']);
  assert.deepEqual(Object.keys(trig[0]).at(-1), 'returns');
  const cmds = JSON.parse(cli(text, 'commands', '-f', 'json'));
  assert.deepEqual(cmds.map((r) => r.returns), ['Match | swiped-right', '']);
  assert.match(cli(text, 'triggers'), /\{trigger,part,type,route,actor,reaches,returns\}/);
  assert.match(cli(text, 'commands', '-f', 'text'), /returns/);
  const plain = text.replace(RET, '');
  assert.ok(!/returns/.test(cli(plain, 'triggers')));
  assert.ok(!/returns/.test(cli(plain, 'commands', '-f', 'json')));
});

test('FR-009: models with no @returns draw as before', () => {
  const plain = SWIPE('');
  assert.ok(!notes(plain, 'swipeRight').some((n) => n.startsWith('returns')));
  // the models from before this syntax; the consistency examples use it on purpose
  for (const f of ['billing.dsl', 'payment-webhook.dsl', 'rate-limiter.dsl', 'twitter-pure.dsl']) {
    const m = parse(fs.readFileSync(path.join(ROOT, 'examples', f), 'utf8'));
    assert.ok(!m.commands.some((c) => c.returns), f);
    assert.ok(!check(m).some((x) => /return/.test(x.rule)), f);
    assert.ok(render(m, 'eventmodel'));
  }
});

test('US5: the docs explain responses', () => {
  const lang = fs.readFileSync(path.join(ROOT, 'docs', 'LANGUAGE.md'), 'utf8');
  const part = lang.slice(lang.indexOf('#### Responses'), lang.indexOf('---', lang.indexOf('#### Responses')));
  assert.ok(lang.indexOf('#### Responses') > lang.indexOf('#### Append conditions'));
  for (const t of ['@returns', ' | ', ' from ', 'unknown-return', 'unsourced-return-field', '```eventline']) assert.ok(part.includes(t), t);
  assert.match(lang, /returns\s+=\s+"@returns\("/);
  assert.match(fs.readFileSync(path.join(ROOT, 'docs', 'GLOSSARY.md'), 'utf8'), /### Response/);
  assert.match(fs.readFileSync(path.join(ROOT, 'docs', 'EVENT-MODELING.md'), 'utf8'), /@returns/);
  assert.match(fs.readFileSync(path.join(ROOT, 'EVENTLINE-AXI.md'), 'utf8'), /`returns` column/);
});

test('FR-012: the highlighter colors @returns as an annotation', () => {
  const TOKEN = new Function(`return ${fs.readFileSync(path.join(ROOT, 'site', 'playground.js'), 'utf8').match(/const TOKEN = (\/.*\/g);/)[1]}`)();
  assert.deepEqual('go(a) @returns(M { a } from a-done | b-done)'.match(TOKEN).filter((t) => /^[@#]/.test(t)), ['@returns']);
});
