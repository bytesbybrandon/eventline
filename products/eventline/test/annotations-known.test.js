'use strict';

// The known annotation list (#157): one exported list, in step with the code, and no shipped model warns.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { parse, check, ANNOTATIONS } = require('../lib/index.js');

const root = path.join(__dirname, '..');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const unknown = (text) => check(parse(text)).filter((f) => f.rule === 'unknown-annotation').map((f) => f.message);

test('ANNOTATIONS is one frozen, sorted list exported from the package entry', () => {
  assert.ok(Object.isFrozen(ANNOTATIONS));
  assert.deepEqual([...ANNOTATIONS], [...ANNOTATIONS].sort());
  assert.equal(new Set(ANNOTATIONS).size, ANNOTATIONS.length);
});

test('every annotation the library reads is on the known list', () => {
  const read = new Set();
  for (const f of walk(path.join(root, 'lib'))) {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/\b(?:ann|annotations)\.([a-z]\w*)\b/g)) read.add(m[1]);
    for (const m of t.matchAll(/'([a-z][\w-]*)' in (?:[\w.]*\.)?(?:ann|annotations)\b/g)) read.add(m[1]);
    for (const m of t.matchAll(/takeOnce\(\w+(?:\.annotations)?, '([a-z][\w-]*)'/g)) read.add(m[1]);
  }
  read.delete('namespaced'); // the hidden list of namespaced annotations, not an annotation
  assert.ok(read.size > 20, 'the scan finds the annotations the code reads');
  assert.deepEqual([...read].filter((n) => !ANNOTATIONS.includes(n)), []);
  // lib/diagram/system.js draws any read-model annotation whose name holds "cache"; the examples use these two.
  for (const n of ['cache', 'bergcache']) assert.ok(ANNOTATIONS.includes(n), n);
});

test('no file in examples/ reports unknown-annotation', () => {
  for (const f of walk(path.join(root, 'examples')).filter((x) => x.endsWith('.dsl'))) assert.deepEqual(unknown(fs.readFileSync(f, 'utf8')), [], f);
});

test('the 50x bench model keeps its annotation names and reports no unknown-annotation (#171)', () => {
  const file = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'bench-')), '50x.dsl');
  require('node:child_process').execFileSync(process.execPath, [path.join(root, 'scripts', 'bench.js'), '--write', file]);
  const text = fs.readFileSync(file, 'utf8');
  assert.equal(text.match(/@partition\(/g).length, 50 * fs.readFileSync(path.join(root, 'examples', 'twitter-pure.dsl'), 'utf8').match(/@partition\(/g).length);
  assert.deepEqual(unknown(text), []);
});

test('no eventline example the docs site checks reports unknown-annotation', async () => {
  const { looksLikeEventline } = await import(pathToFileURL(path.join(root, '..', '..', 'docs-site', 'src', 'code', 'eventline-source.mjs')).href);
  const found = [];
  for (const f of fs.readdirSync(path.join(root, 'docs')).filter((x) => x.endsWith('.md'))) {
    const text = fs.readFileSync(path.join(root, 'docs', f), 'utf8');
    for (const m of text.matchAll(/^```([\w-]*)\n([\s\S]*?)^```$/gm)) {
      if (!((!m[1] || m[1] === 'text') && looksLikeEventline(m[2]))) continue;
      let messages;
      try { messages = unknown(m[2]); } catch { continue; } // fragments that do not parse are docs-examples.test.js's concern
      if (messages.length) found.push(`${f}:${text.slice(0, m.index).split('\n').length} ${messages.join('; ')}`);
    }
  }
  assert.deepEqual(found, []);
});
