'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

test('the package entry parses, checks and draws a model', () => {
  const api = require('eventline-axi');
  const model = api.parse('user -> go()\n  --[bad]--> reject NOPE\n  --[default]--> [a-b]\n');
  assert.equal(model.commands[0].branches[0].reject, 'NOPE');
  assert.ok(Array.isArray(api.check(model)));
  assert.match(api.render(model, 'eventmodel'), /^<svg/);
  assert.deepEqual(api.KINDS.slice(0, 2), ['eventmodel', 'context']);
  assert.throws(() => api.parse('user -> go('), api.ParseError);
});

test('the package entry and the format entry pull in no Node built-ins or dependencies but the kernel id form, nearest-match, profiles and diagnostics, so they bundle for a browser', () => {
  const lib = path.join(__dirname, '..', 'lib');
  for (const key of Object.keys(require.cache)) if (key.startsWith(lib)) delete require.cache[key];
  const external = [];
  const load = Module._load;
  Module._load = function (request, ...rest) {
    if (!request.startsWith('.')) external.push(request);
    return load.call(this, request, ...rest);
  };
  try { require('../lib/index.js'); require('../lib/format.js'); } finally { Module._load = load; }
  // The kernel's id form, nearest-match, profiles and diagnostics are pure, and scripts/build-site.js bundles them (#160); anything else would break the browser bundle.
  // check() requires lib/rules/extensions.js, and through it the kernel's registry, only when extensions are given.
  assert.deepEqual([...new Set(external)].sort(), ['@productline/kernel/diagnostics', '@productline/kernel/id-form', '@productline/kernel/nearest', '@productline/kernel/profiles']);
});

test('only lib/rules/extensions.js and the Node-only lib/folder.js require the kernel entry, and check loads it only when extensions are given', () => {
  const fs = require('node:fs');
  const lib = path.join(__dirname, '..', 'lib');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const users = walk(lib).filter((f) => /require\(['"]@productline\/kernel['"]\)/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(lib, f));
  // lib/folder.js builds load()'s source map (#159); the pure entry never reaches it.
  assert.deepEqual(users.sort(), ['folder.js', path.join('rules', 'extensions.js')]);
  assert.match(fs.readFileSync(path.join(lib, 'rules', 'index.js'), 'utf8'), /opts\.extensions && opts\.extensions\.length \? require\('\.\/extensions'\)/);
});

test('the parser entry exposes parse only and loads neither the rules nor the diagram, so a parse-only bundle stays small (#282)', () => {
  const lib = path.join(__dirname, '..', 'lib');
  for (const key of Object.keys(require.cache)) if (key.startsWith(lib)) delete require.cache[key];
  const parser = require('eventline-axi/parser');
  assert.deepEqual(Object.keys(parser), ['parse']);
  assert.equal(parser.parse('user -> go()\n  --[default]--> [a-b]\n').commands[0].name, 'go');
  const loaded = Object.keys(require.cache).filter((k) => k.startsWith(lib)).map((k) => path.relative(lib, k));
  assert.deepEqual(loaded.filter((f) => /^(rules|diagram)[\\/]/.test(f)), []);
});
