'use strict';

// The annotation table (spec 079): every form parses on everything it goes on, and every fixed word passes its check.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { KINDS } = require('@productline/kernel').ids;
const { parse, check, ANNOTATION_TABLE, ANNOTATIONS } = require('../lib/index.js');
const filled = require('./fixtures/annotation-forms.js');

const REST = 'event went { id }\nreadmodel V(id) = [went*(id)] => {\n  n: count(went*(id))\n}\n';
/* A model with one annotation on one kind of element; the command states no boundary, as @split asks. */
const HOSTS = {
  command: (a) => `user -> go(id) ${a}\non [went*(id)]\n  --[default]--> [went { id }]\n${REST}`,
  view: (a) => `user -> go(id) @position\n  --[default]--> [went { id }]\nevent went { id }\nreadmodel V(id) = [went*(id)] => {\n  n: count(went*(id))\n} ${a}\n`,
  policy: (a) => `${REST}policy P = went { id } ${a}\n  -> w -> go(id)\n`,
  boundary: (a) => `boundary B(id) ${a}\n${REST}`,
  event: (a) => `event went { id } ${a}\n`,
  context: (a) => `context C ${a} {\n}\n${REST}`,
  actor: (a) => `actor user { auth: session } ${a}\n${REST}`,
  service: (a) => `service mailer ${a}\n${REST}`,
  worker: (a) => `worker w { concurrency: 4 } ${a}\n${REST}`,
  read: (a) => `user -> go(id)\nfrom [V(id) ${a}]\n  --[default]--> [went { id }]\n${REST}`,
  recorded: (a) => `user -> go(id)\n  --[default]--> [went { id } ${a}]\n${REST}`,
};
const written = (name) => `@${filled(name)}`;
const MISPLACED = /^(unknown-annotation|confidence-placement|tags-on-recording|optional-on)$/;

test('the table lists places the kernel names, and the two inside a statement', () => {
  for (const [name, e] of Object.entries(ANNOTATION_TABLE)) for (const on of e.on) assert.ok([...KINDS, 'read', 'recorded'].includes(on), `${name} on ${on}`);
  assert.deepEqual([...ANNOTATIONS], Object.keys(ANNOTATION_TABLE));
});

test('every annotation parses in its form on everything it goes on, with no finding about its name or place', () => {
  for (const [name, e] of Object.entries(ANNOTATION_TABLE)) {
    for (const on of e.on) {
      const text = HOSTS[on](written(name));
      let model;
      assert.doesNotThrow(() => { model = parse(text); }, `${name} on ${on}`);
      assert.deepEqual(check(model).filter((f) => MISPLACED.test(f.rule)).map((f) => f.message), [], `${name} on ${on}`);
    }
  }
});

test('a form marks one place for the caret, and its names are the shape the parser takes', () => {
  for (const [name, e] of Object.entries(ANNOTATION_TABLE)) assert.ok(!e.form || e.form.split('|').length === 2, name);
});

test('every fixed word passes the check that reads it, and another word does not', () => {
  const rule = { confidence: 'confidence-level', query: 'query-returns', hotspot: 'hotspot-invalid', trigger: 'trigger-type' };
  const outcome = (name, key, word) => {
    const text = key === '_' ? `@${name}(${word})` : name === 'hotspot' ? `@hotspot("Q", ${key}=${word}${word === 'request' ? ', concerns="x"' : ''})` : `@${name}(${key}=${word})`;
    try { return check(parse(HOSTS[ANNOTATION_TABLE[name].on[0]](text))).some((f) => f.rule === rule[name]) ? 'refused' : 'taken'; } catch { return 'refused'; }
  };
  for (const [name, e] of Object.entries(ANNOTATION_TABLE)) {
    for (const [key, words] of Object.entries(e.values)) {
      for (const word of words) assert.equal(outcome(name, key, word), 'taken', `${name} ${key} ${word}`);
      assert.equal(outcome(name, key, 'nonsense'), 'refused', `${name} ${key}`);
    }
  }
});

test('the keyword and annotation tables in docs/LANGUAGE.md are the ones the library holds (spec 079 FR-011)', () => {
  const { render, FILE } = require('../scripts/build-words-doc');
  const text = fs.readFileSync(FILE, 'utf8');
  assert.equal(text, render(text), 'run: node scripts/build-words-doc.js');
  assert.throws(() => render('no marks'), /no marks for the keywords table/);
});
