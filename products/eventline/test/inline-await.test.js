'use strict';

/* A position wait on an inline read model (issue #125, specs/033-inline-await). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parse, check, RULES } = require('../lib');

const ROOT = path.join(__dirname, '..');
const SWIPE = 'actor user\nevent pair-matched { swiperId, targetId }\n\nuser -> swipeRight(swiperId, targetId) @position\n  --[default]--> [pair-matched { swiperId, targetId }]\n';
const LIKE = 'user -> likeProfile(swiperId, targetId) @position\n  --[default]--> [pair-matched { swiperId, targetId }]\n';
const VIEW = (update = '@update(inline)', awaits = '@awaits(swipeRight)', kw = 'readmodel', sources = 'pair-matched*(swiperId)') => `\n${kw} Matches(swiperId) = [${sources}] => { targetId } ${update}\n  ${awaits}\n`;
const US1 = SWIPE + VIEW();
const MESSAGE = (cmds) => `Read model "Matches" is @update(inline), so it is already current when the write returns, and @awaits(${cmds}) waits for nothing. Drop @awaits, or declare the read model @update(async).`;

const all = (text) => check(parse(text));
const found = (text, rule = 'inline-await') => all(text).filter((f) => f.rule === rule);
const lineOf = (text, word) => text.split('\n').findIndex((l) => l.startsWith(word)) + 1;

test('US1: an inline read model with @awaits warns once on its line', () => {
  const [f, ...rest] = found(US1);
  assert.equal(rest.length, 0);
  assert.equal(f.severity, 'warn');
  assert.equal(f.profile, 'core');
  assert.equal(f.category, 'references');
  assert.equal(f.line, lineOf(US1, 'readmodel'));
  assert.equal(f.message, MESSAGE('swipeRight'));
});

test('US1: several awaited commands give one warning naming them in written order', () => {
  const text = SWIPE + LIKE + VIEW('@update(inline)', '@awaits(swipeRight, likeProfile)');
  const f = found(text);
  assert.equal(f.length, 1);
  assert.equal(f[0].message, MESSAGE('swipeRight, likeProfile'));
  assert.equal(found(text, 'unknown-await').length, 0);
});

test('US1: the short form view warns the same', () => {
  const text = SWIPE + VIEW('@update(inline)', '@awaits(swipeRight)', 'view');
  assert.deepEqual(found(text).map((f) => [f.line, f.message]), [[lineOf(text, 'view'), MESSAGE('swipeRight')]]);
});

test('US1: @accept accepts the finding with no accept-unused', () => {
  const text = SWIPE + VIEW('@update(inline)', '@awaits(swipeRight) @accept(rule="inline-await", reason="Kept while the projector moves")');
  const f = found(text);
  assert.equal(f.length, 1);
  assert.deepEqual(f[0].accepted, { reason: 'Kept while the projector moves' });
  assert.equal(found(text, 'accept-unused').length, 0);
});

test('FR-005: unknown-await and unrelated-await still fire, after inline-await', () => {
  const order = (text) => all(text).filter((f) => /await/.test(f.rule)).map((f) => f.rule);
  assert.deepEqual(order(SWIPE + VIEW('@update(inline)', '@awaits(nothing)')), ['inline-await', 'unknown-await']);
  assert.deepEqual(order(SWIPE + VIEW('@update(inline)', '@awaits(swipeRight)', 'readmodel', 'swiped-right*(swiperId)')), ['inline-await', 'unrelated-await']);
});

test('FR-005: inline-foreign-event keeps its place and inline-await also fires', () => {
  const text = 'actor user\ncontext Billing {\n  user -> swipeRight(swiperId, targetId) @position\n    --[default]--> [pair-matched { swiperId, targetId }]\n}\ncontext Shipping {\n  readmodel Matches(swiperId) = [pair-matched*(swiperId)] => { targetId } @update(inline) @awaits(swipeRight)\n}\n';
  const rules = all(text).map((f) => f.rule).filter((r) => r === 'inline-foreign-event' || r === 'inline-await');
  assert.deepEqual(rules, ['inline-foreign-event', 'inline-await']);
});

test('Edge: two read models of one name, in two contexts (#51), warn each on its own line', () => {
  const text = `${SWIPE}context A {\n${VIEW()}}\ncontext B {\n${VIEW()}}\n`;
  const lines = text.split('\n').map((l, i) => l.startsWith('readmodel') && i + 1).filter(Boolean);
  assert.equal(lines.length, 2);
  assert.deepEqual(found(text).map((f) => f.line), lines);
});

test('US2: async, undeclared, or no wait stay quiet', () => {
  assert.equal(found(SWIPE + VIEW('@update(async)')).length, 0);
  assert.equal(found(SWIPE + VIEW('')).length, 0);
  assert.equal(found(SWIPE + VIEW('@update(inline)', '')).length, 0);
});

test('FR-006: the catalogue entry, its clean good example and its bad example', () => {
  const rule = RULES.find((r) => r.id === 'inline-await');
  assert.equal(rule.title, 'A read model updated inline waits for a position');
  assert.equal(rule.profile, 'core');
  assert.equal(rule.severity, 'warn');
  assert.equal(rule.category, 'references');
  assert.deepEqual(check(parse(rule.example.good)), []);
  assert.deepEqual(check(parse(rule.example.bad)).map((f) => f.rule), ['inline-await']);
  assert.ok(rule.example.bad.startsWith('// counterexample'));
  const ids = RULES.map((r) => r.id);
  assert.equal(ids.indexOf('inline-await'), ids.indexOf('unrelated-await') + 1);
});

test('FR-008: no example and no complete docs block reports inline-await', async () => {
  const { looksLikeEventline } = await import(pathToFileURL(path.join(ROOT, '..', '..', 'docs-site', 'src', 'code', 'eventline-source.mjs')).href);
  const MARKER = /^\s*\/\/ (fragment|counterexample)\b/;
  const sources = fs.readdirSync(path.join(ROOT, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(ROOT, 'examples', f), 'utf8')]);
  for (const f of fs.readdirSync(path.join(ROOT, 'docs')).filter((x) => x.endsWith('.md'))) {
    const text = fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8');
    for (const [, lang, code] of text.matchAll(/^```([\w-]*)\n([\s\S]*?)^```$/gm)) {
      if ((lang === 'eventline' || ((!lang || lang === 'text') && looksLikeEventline(code))) && !MARKER.test(code)) sources.push([f, code]);
    }
  }
  assert.ok(sources.length > 20);
  for (const [name, code] of sources) assert.deepEqual(found(code).map((f) => f.message), [], name);
});
