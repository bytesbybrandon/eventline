'use strict';

// The consistency guide's models check cleanly under every profile, and each model with a board is its example file verbatim.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parse, check } = require('../lib/index.js');
const { PROFILES } = require('../lib/rules');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const FILES = ['swipe-right', 'swipe-right-pair-stream', 'username'];
const page = read('docs/CONSISTENCY.md');

/* Errors and warnings under every profile; info and accepted findings are allowed. */
function dirty(text) {
  const model = parse(text);
  return PROFILES.flatMap((profile) => check(model, { profile }).filter((f) => !f.accepted && (f.severity === 'error' || f.severity === 'warn')).map((f) => `${profile} ${f.rule}: ${f.message}`));
}

/* The blocks the docs site highlights as eventline (tagEventline in docs-site/scripts/sync-docs.mjs). */
async function modelBlocks() {
  const { looksLikeEventline } = await import(pathToFileURL(path.join(root, '..', '..', 'docs-site', 'src', 'code', 'eventline-source.mjs')).href);
  return [...page.matchAll(/^```([\w-]*)\n([\s\S]*?)^```\n(?:\n?<!-- board: ([\w-]+) -->)?/gm)]
    .filter(([, lang, code]) => lang === 'eventline' || ((!lang || lang === 'text') && looksLikeEventline(code)))
    .map((m) => ({ code: m[2], board: m[3], line: page.slice(0, m.index).split('\n').length }));
}

test('the three consistency examples have no errors or warnings under any profile', () => {
  for (const f of FILES) assert.deepEqual(dirty(read(`examples/${f}.dsl`)), [], f);
});

test('every model block on the consistency page is complete and has no errors or warnings under any profile', async () => {
  const blocks = await modelBlocks();
  assert.ok(blocks.length >= 4, 'the three examples and the strict daily limit');
  for (const b of blocks) assert.deepEqual(dirty(b.code), [], `docs/CONSISTENCY.md:${b.line}`);
});

test('each model with a board is its example file verbatim, and every example has one', async () => {
  const boards = (await modelBlocks()).filter((b) => b.board);
  assert.deepEqual(boards.map((b) => b.board).sort(), [...FILES].sort());
  for (const b of boards) assert.equal(b.code, read(`examples/${b.board}.dsl`), `docs/CONSISTENCY.md:${b.line} differs from examples/${b.board}.dsl`);
  assert.equal((page.match(/<!-- board: /g) || []).length, boards.length, 'every board marker follows a model block');
});

test('the lagging-guard trap is shown as validate output, not as a model', () => {
  assert.match(page, /```console\n[^`]*warn,lagging-guard/);
});
