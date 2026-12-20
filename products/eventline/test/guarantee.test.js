'use strict';

/* Guarantee tests: what parse, check and every diagram return today, pinned so a refactor can prove it changed nothing.
 * Regenerate only on purpose, and say why in the PR: UPDATE_GOLDENS=1 node --test test/guarantee.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, check, linkMap, KINDS } = require('../lib');
const { buildBoard } = require('../lib/diagram/board');
const { BUILDERS } = require('../lib/diagram/system');
const { sourceRanges } = require('../lib/diagram/links');
const { PROFILES } = require('../lib/rules');

const dir = path.join(__dirname, 'fixtures', 'guarantee');
const plain = (x) => JSON.parse(JSON.stringify(x));

/* Compares with the stored golden, or writes it when UPDATE_GOLDENS is set. */
function golden(name, actual) {
  const file = path.join(dir, `${name}.json`);
  const value = plain(actual);
  if (process.env.UPDATE_GOLDENS) fs.writeFileSync(file, `${JSON.stringify(value, null, 1)}\n`);
  assert.deepEqual(value, JSON.parse(fs.readFileSync(file, 'utf8')), `${name} differs from its golden`);
}

const attempt = (fn) => { try { return fn(); } catch (err) { if (!err.code) throw err; return { error: err.code }; } };

/* Everything a model gives: the parsed model, check under every profile, every diagram, the links and the source ranges. */
function snapshot(text) {
  const model = parse(text);
  const kinds = KINDS.filter((k) => k !== 'flow' || model.flows.length); // a model without a flow keeps the snapshot it had before #34
  return {
    model: { ...model.toJSON(), declarations: model.declarations },
    check: Object.fromEntries(PROFILES.map((profile) => [profile, check(model, { profile })])),
    diagrams: Object.fromEntries(kinds.map((kind) => [kind, attempt(() => (kind === 'eventmodel' ? buildBoard(model) : BUILDERS[kind](model)))])),
    links: linkMap(model),
    ranges: Object.fromEntries(kinds.map((kind) => [kind, Object.fromEntries(sourceRanges(model, kind))])),
  };
}

const { MODELS, BROKEN } = require('./fixtures/guarantee/models');

for (const [name, text] of Object.entries(MODELS)) {
  test(`guarantee: ${name} parses, checks, draws and links as it did`, () => golden(name, snapshot(text)));
}


test('guarantee: every parse error keeps its message and line', () => {
  golden('parse-errors', BROKEN.map((text) => {
    try { parse(text); return { text, error: null }; } catch (err) { return { text, error: err.message, line: err.line }; }
  }));
});
