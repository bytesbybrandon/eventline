'use strict';

/* Where @confidence is written and which levels it uses (issue #68, specs/042-confidence-annotations). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check } = require('../lib');
const { RULES } = require('../lib/rules/catalogue');

const RULE_IDS = ['confidence-placement', 'confidence-level'];
const found = (text) => check(parse(text)).filter((f) => RULE_IDS.includes(f.rule)).map((f) => [f.rule, f.severity, f.line, f.message]);
const PLACE = (what) => `@confidence on ${what} means nothing there; confidence belongs on an event where it is recorded, as in [event { ... } @confidence(level="low")].`;
const LEVEL = (event, problems) => `@confidence on event "${event}" cannot be read: ${problems}. Write @confidence(level="high" | "medium" | "low") with an optional reason and asOf.`;
const recorded = (ann) => `user -> place(id)\n  --[default]--> [order-placed { id } ${ann}]\n`;

test('US1: @confidence on a statement is reported at its line, naming the statement', () => {
  const model = [
    'boundary Order(id) @confidence(level="low")',
    'event order-placed { id } @confidence(level="low")',
    'user -> place(id) in Order(id) @confidence(level="high")',
    '  --[default]--> [order-placed { id }]',
    'readmodel Orders(id) = [order-placed*(id)] => { id } @confidence(level="low")',
    'order-placed { id } @confidence(level="low") -> clerk -> place(id)',
    'policy Ship = order-placed { id } @confidence(level="low") -> clerk -> place(id)',
    'every 5 minutes @confidence(level="low") -> clerk -> place(id)',
  ].join('\n');
  assert.deepEqual(found(model).sort((a, b) => a[2] - b[2]), [
    ['confidence-placement', 'warn', 1, PLACE('boundary "Order"')],
    ['confidence-placement', 'warn', 2, PLACE('event declaration "order-placed"')],
    ['confidence-placement', 'warn', 3, PLACE('command "user -> place"')],
    ['confidence-placement', 'warn', 5, PLACE('read model "Orders"')],
    ['confidence-placement', 'warn', 6, PLACE('policy on "order-placed"')],
    ['confidence-placement', 'warn', 7, PLACE('policy Ship')],
    ['confidence-placement', 'warn', 8, PLACE('policy on "every 5 minutes"')],
  ]);
});

test('US1: recordings in a branch, a policy rule and an always edge are valid places', () => {
  const model = [
    'user -> place(id)',
    '  --[default]--> [order-placed { id } @confidence(level="low")]',
    '  --[always]--> [order-logged { id } @confidence(level="medium", reason="stale_read", asOf=cache.timestamp)]',
    'order-placed { id } --[late]--> [order-flagged { id } @confidence(level="high", asOf="5m ago")]',
  ].join('\n');
  assert.deepEqual(found(model), []);
});

test('US1: other annotations on statements are untouched', () => {
  const model = 'boundary Order(id) @cost(tier=1) @ops(owner="a") @team("x")\nuser -> place(id) in Order(id) @team("x")\n  --[default]--> [order-placed { id } @team("x")]\n';
  assert.deepEqual(found(model), []);
});

test('US2: every way a recording confidence can be wrong gives one finding listing its problems', () => {
  const cases = [
    ['@confidence(level="banana")', 'level "banana" is not high, medium or low'],
    ['@confidence', 'the level is missing'],
    ['@confidence()', 'the level is missing'],
    ['@confidence(reason="x")', 'the level is missing'],
    ['@confidence(level="LOW")', 'level "LOW" is not high, medium or low'],
    ['@confidence(level="low", colour="red")', 'unknown key colour'],
    ['@confidence("low")', 'a value without a key; the level is missing'],
    ['@confidence<low>', 'a value without a key; the level is missing'],
    ['@confidence(level="low") @confidence(level="high")', '@confidence is written more than once'],
    ['@confidence("x", level="nope", colour="red", size=2)', 'a value without a key; level "nope" is not high, medium or low; unknown key colour; unknown key size'],
  ];
  for (const [ann, problems] of cases) assert.deepEqual(found(recorded(ann)), [['confidence-level', 'warn', 2, LEVEL('order-placed', problems)]], ann);
});

test('US2: the three levels, with or without reason and asOf, and an unquoted level are valid', () => {
  for (const ann of ['@confidence(level="high")', '@confidence(level="medium", reason="r")', '@confidence(level="low", reason="r", asOf=clock.wall())', '@confidence(level=low)']) {
    assert.deepEqual(found(recorded(ann)), [], ann);
  }
});

test('US2: policy rule and always edge recordings are reported at their own line', () => {
  const model = 'user -> place(id)\n  --[default]--> [order-placed { id }]\n  --[always]--> [order-logged { id } @confidence(level="x")]\norder-placed { id }\n  --[late]--> [order-flagged { id } @confidence]\n';
  assert.deepEqual(found(model), [
    ['confidence-level', 'warn', 3, LEVEL('order-logged', 'level "x" is not high, medium or low')],
    ['confidence-level', 'warn', 5, LEVEL('order-flagged', 'the level is missing')],
  ]);
});

test('US2: the issue model gives one placement finding and one level finding', () => {
  const model = 'user -> place(id) @confidence(level="banana") --[default]--> [order-placed { id } @confidence(level="banana")]\n';
  assert.deepEqual(found(model), [
    ['confidence-placement', 'warn', 1, PLACE('command "user -> place"')],
    ['confidence-level', 'warn', 1, LEVEL('order-placed', 'level "banana" is not high, medium or low')],
  ]);
});

test('US3: every @confidence in examples, site examples and docs fences gives no confidence finding', () => {
  const root = path.join(__dirname, '..');
  const files = ['examples', 'site/examples'].flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.dsl')).map((f) => path.join(root, d, f)));
  let seen = 0;
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('@confidence')) continue;
    seen++;
    assert.deepEqual(found(text), [], file);
  }
  assert.ok(seen >= 2, 'the rate limiter example and its site copy carry @confidence');
  for (const page of ['LANGUAGE.md', 'GLOSSARY.md', 'EXAMPLES.md']) {
    const text = fs.readFileSync(path.join(root, 'docs', page), 'utf8');
    for (const m of text.matchAll(/^```[\w-]*\n([\s\S]*?)^```$/gm)) {
      for (const line of m[1].split('\n').filter((l) => l.includes('@confidence(') && !/^\s*[\w_]+\s*=/.test(l)) /* a grammar production is not an example */) {
        assert.match(line, /\[|^\s*\}/, `${page}: ${line.trim()} shows @confidence outside a recording`);
      }
    }
  }
});

test('the catalogue examples: each bad example gives only its own rule, each good one none', () => {
  for (const id of RULE_IDS) {
    const r = RULES.find((x) => x.id === id);
    assert.ok(r && r.profile === 'core' && r.severity === 'warn' && r.category === 'structure', id);
    assert.deepEqual(found(r.example.bad).map((f) => f[0]), [id], id);
    assert.deepEqual(found(r.example.good), [], id);
  }
});
