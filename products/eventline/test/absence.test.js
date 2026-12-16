'use strict';

/* Absence checks: a * fact may read no events, and optional-on points to it (issue #82, specs/007-absence-checks). */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check } = require('../lib');

const PROFILES = ['core', 'workshop', 'eventmodeling', 'slicerm'];
const section = () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'LANGUAGE.md'), 'utf8');
  const start = doc.indexOf('#### Absence checks');
  assert.ok(start > 0, 'docs/LANGUAGE.md has an Absence checks heading');
  return doc.slice(start, doc.indexOf('\n### ', start));
};

test('US1: the absence check example is a full model with no errors or warnings under every rule set', () => {
  const example = /```text\n([\s\S]*?)```/.exec(section())[1];
  assert.ok(!/^\s*\/\/ (fragment|counterexample)/.test(example), 'not a fragment');
  for (const profile of PROFILES) {
    const bad = check(parse(example), { profile }).filter((f) => f.severity === 'error' || f.severity === 'warn');
    assert.deepEqual(bad.map((f) => `${f.rule}: ${f.message}`), [], profile);
  }
});

test('US2: optional-on names each marked fact and suggests a fix that fits it', () => {
  const findings = (on) => check(parse(`a -> go(id)\n  on [${on}]\n  --[default]--> [done { id }]`)).filter((f) => f.rule === 'optional-on');
  const plain = findings('username-claimed(username) @optional');
  assert.equal(plain.length, 1);
  assert.match(plain[0].message, /"username-claimed"/);
  assert.ok(plain[0].message.includes('username-claimed*(username)') && plain[0].message.includes('count(username-claimed)'), plain[0].message);
  const bare = findings('started @optional');
  assert.ok(bare[0].message.includes('started*') && !bare[0].message.includes('started*('), bare[0].message);
  const two = findings('x-a(id) @optional, x-b(id) @optional');
  assert.equal(two.length, 2, 'one finding per marked fact');
  const star = findings('x-a*(id) @optional');
  assert.equal(star.length, 1);
  assert.match(star[0].message, /already be empty/);
  assert.ok(!star[0].message.includes('count('), star[0].message);
});
