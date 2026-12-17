'use strict';

/* The kernel runs in a bare sandbox: no require of Node modules, no process, no fs, only its own relative files. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const pkg = path.join(__dirname, '..');

/* Loads file and its relative requires inside one fresh context; any other require throws. */
function loadPure(file, context = vm.createContext({}), cache = new Map()) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const require = (spec) => {
    if (!spec.startsWith('.')) throw new Error(`${path.relative(pkg, file)} requires ${spec}; the kernel must stay pure`);
    const base = path.resolve(path.dirname(file), spec);
    const target = [base, `${base}.js`, path.join(base, 'index.js')].find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (!target) throw new Error(`cannot resolve ${spec} from ${file}`);
    return loadPure(target, context, cache);
  };
  const wrapper = vm.runInContext(`(function (module, exports, require) {${fs.readFileSync(file, 'utf8')}\n})`, context, { filename: file });
  wrapper(module, module.exports, require);
  return module.exports;
}

test('the kernel loads with no Node modules and no process', () => {
  const entry = require.resolve('..');
  assert.deepEqual(Object.keys(loadPure(entry)), Object.keys(require('..')));
});

test('the example extension loads with no Node modules and no process', () => {
  const entry = require.resolve('../example.js');
  assert.equal(loadPure(entry).namespace, 'example');
});

test('the id form loads alone, requiring nothing', () => {
  assert.equal(loadPure(require.resolve('../lib/id-form.js')).ID.source, '^[a-z][a-z0-9-]{0,63}$');
});

test('the sandbox refuses a Node module and has no process', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'kernel-purity-'));
  try {
    fs.writeFileSync(path.join(dir, 'fs.js'), "require('fs');");
    fs.writeFileSync(path.join(dir, 'proc.js'), 'module.exports = process.env;');
    assert.throws(() => loadPure(path.join(dir, 'fs.js')), /requires fs; the kernel must stay pure/);
    assert.throws(() => loadPure(path.join(dir, 'proc.js')), /process is not defined/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
