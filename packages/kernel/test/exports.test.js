'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const kernel = require('..');
const pkg = require('../package.json');

test('the entry exports exactly the contract', () => {
  assert.deepEqual(Object.keys(kernel).sort(), ['KernelError', 'SEVERITIES', 'TIERS', 'acceptRule', 'buildOverlay', 'canAccept', 'createRegistry', 'createSourceMap', 'createView', 'defineExtension', 'finding', 'ids', 'resolveProfiles', 'runCarrier', 'runRules'].sort());
  assert.deepEqual(Object.keys(kernel.ids).sort(), ['ID', 'KINDS', 'createIndex', 'elementKey', 'isId']);
});

test('the package publishes public, with no dependencies, and ships every entry', () => {
  assert.deepEqual(pkg.publishConfig, { access: 'public' });
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(Object.keys(pkg.exports), ['.', './id-form', './nearest', './profiles', './diagnostics', './example', './conformance', './package.json']);
  for (const target of Object.values(pkg.exports)) assert.ok(pkg.files.some((f) => target === `./${f}` || target.startsWith(`./${f}/`)) || target === './package.json', target);
});

test('conformance is not reachable from the pure entry', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const dir = path.join(__dirname, '..');
  const sources = ['index.js', 'example.js', ...fs.readdirSync(path.join(dir, 'lib')).map((f) => `lib/${f}`)];
  for (const f of sources) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /require\([^)]*conformance/, f);
});

test('the profiles and diagnostics subpaths give the same functions as the entry', () => {
  assert.equal(require('@productline/kernel/profiles').resolveProfiles, kernel.resolveProfiles);
  const d = require('@productline/kernel/diagnostics');
  assert.equal(d.acceptRule, kernel.acceptRule);
  assert.equal(d.canAccept, kernel.canAccept);
});
