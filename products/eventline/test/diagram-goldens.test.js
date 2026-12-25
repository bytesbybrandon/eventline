'use strict';

/* Spec 072 SC-003: a hash of every diagram drawn without --context, for every example, kind, format and theme,
 * recorded before the context view changed any diagram code. Regenerate only on purpose, and say why in the PR:
 * UPDATE_GOLDENS=1 node --test test/diagram-goldens.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parse, render, KINDS } = require('../lib');
const { FORMATS } = require('../lib/diagram/kinds');

const file = path.join(__dirname, 'fixtures', 'diagram-goldens.json');
const examples = path.join(__dirname, '..', 'examples');

function hashes() {
  const out = {};
  for (const name of fs.readdirSync(examples).filter((f) => f.endsWith('.dsl')).sort()) {
    const model = parse(fs.readFileSync(path.join(examples, name), 'utf8'));
    for (const kind of KINDS) for (const format of Object.keys(FORMATS)) for (const theme of ['light', 'dark']) {
      let text;
      try { text = render(model, kind, format, theme); } catch (err) { if (!err.code) throw err; text = `error:${err.code}`; }
      out[`${name} ${kind} ${format} ${theme}`] = crypto.createHash('sha256').update(text).digest('hex');
    }
  }
  return out;
}

test('every whole-model diagram of every example is unchanged', () => {
  const actual = hashes();
  if (process.env.UPDATE_GOLDENS) fs.writeFileSync(file, `${JSON.stringify(actual, null, 1)}\n`);
  assert.deepEqual(actual, JSON.parse(fs.readFileSync(file, 'utf8')));
});
