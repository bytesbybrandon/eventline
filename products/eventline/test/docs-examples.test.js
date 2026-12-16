'use strict';

// Every eventline example in docs/ works, unless it says it is a fragment or a counterexample,
// and every page follows the writing rules: one sentence per line, no em dashes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parse, check } = require('../lib/index.js');

const dir = path.join(__dirname, '..', 'docs');
// docs/superpowers/ holds internal design notes, not published pages, so only the top level is checked
const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
const MARKER = /^\s*\/\/ (fragment|counterexample)\b/;

test('every complete eventline example in docs/ parses and has no errors', async () => {
  const { looksLikeEventline } = await import(pathToFileURL(path.join(__dirname, '..', '..', '..', 'docs-site', 'src', 'code', 'eventline-source.mjs')).href);
  const failures = [];
  for (const [file, text] of pages) {
    // the same blocks the docs site tags as eventline (tagEventline in docs-site/scripts/sync-docs.mjs)
    for (const m of text.matchAll(/^```([\w-]*)\n([\s\S]*?)^```$/gm)) {
      const [, lang, code] = m;
      if (!((!lang || lang === 'text') && looksLikeEventline(code)) || MARKER.test(code)) continue;
      const line = text.slice(0, m.index).split('\n').length;
      try {
        const errors = check(parse(code)).filter((f) => f.severity === 'error');
        if (errors.length) failures.push(`${file}:${line} ${errors.map((f) => f.message).join('; ')}`);
      } catch (e) {
        failures.push(`${file}:${line} ${e.message}`);
      }
    }
  }
  assert.deepEqual(failures, [], 'fix the example, or start it with // fragment or // counterexample');
});

test('docs/ pages use one sentence per line and no em dashes', () => {
  const failures = [];
  for (const [file, text] of pages) {
    let code = false;
    text.split('\n').forEach((raw, i) => {
      if (raw.includes('\u2014')) failures.push(`${file}:${i + 1} em dash`);
      if (/^\s*```/.test(raw)) code = !code;
      if (code || /^\s*\|/.test(raw)) return;
      // quoted speech, inline code and link targets may hold several sentences
      // a list number (1.) or a numbered heading (## 6.) is not a sentence end
      const prose = raw.replace(/^\s*(>\s*)?(#+\s*)?\d+\.\s+/, '').replace(/`[^`]*`/g, '').replace(/"[^"]*"/g, '').replace(/\]\([^)]*\)/g, ']').replace(/\b(e\.g|i\.e|vs|etc)\./g, '$1');
      if (/[.!?] +[A-Z]/.test(prose)) failures.push(`${file}:${i + 1} more than one sentence`);
    });
  }
  assert.deepEqual(failures, []);
});
