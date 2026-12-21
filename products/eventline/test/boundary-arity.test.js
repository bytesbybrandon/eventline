'use strict';

// #66: a command's in Name(args) must supply as many arguments as some declaration of Name has keys.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parse, check, RULES } = require('../lib');

const arity = (text) => check(parse(text)).filter((f) => f.rule === 'boundary-arity');
const messages = (text) => arity(text).map((f) => f.message);
const ORDER = 'boundary Order(orderId, tenantId)\n';
const bind = (args, name = 'place') => `user -> ${name}(id) in Order(${args}) --[default]--> [order-placed { id }]\n`;

test('SC-001: the issue model gives one boundary-arity warning with the exact text and exits 0', () => {
  const text = `${ORDER}user -> place(id) in Order() --[default]--> [order-placed { id }]\n`;
  const found = arity(text);
  assert.equal(found.length, 1);
  assert.equal(found[0].severity, 'warn');
  assert.equal(found[0].line, 2);
  assert.equal(found[0].message, 'Command "user -> place" binds boundary Order with 0 arguments, but Order declares 2 keys');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'arity-'));
  const file = path.join(dir, 'repro.dsl');
  fs.writeFileSync(file, text);
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'eventline-axi'), 'validate', file, '-f', 'json'], { encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes('"boundary-arity"'));
});

test('US1: missing and extra arguments name the counts, singular and plural', () => {
  assert.deepEqual(messages(ORDER + bind('id')), ['Command "user -> place" binds boundary Order with 1 argument, but Order declares 2 keys']);
  assert.deepEqual(messages(ORDER + bind('id, t, extra')), ['Command "user -> place" binds boundary Order with 3 arguments, but Order declares 2 keys']);
  assert.deepEqual(messages('boundary Cart(id)\nuser -> add(a, b) in Cart(a, b) --[default]--> [added { a }]\n'), ['Command "user -> add" binds boundary Cart with 2 arguments, but Cart declares 1 key']);
});

test('US1: nesting, strings, names and whitespace never change the count; an empty slot is dropped', () => {
  for (const args of ['f(id, t), t', '[a, b], "x, y"', '{ a, b }, t', 'tenantId, orderId', 'a, b', '  a ,   b  ']) assert.deepEqual(messages(ORDER + bind(args)), [], args);
  assert.deepEqual(messages(ORDER + bind('id, ')), ['Command "user -> place" binds boundary Order with 1 argument, but Order declares 2 keys']);
  assert.deepEqual(messages(ORDER + bind(', t')), ['Command "user -> place" binds boundary Order with 1 argument, but Order declares 2 keys']);
});

test('#51: a boundary is declared once per scope, so a second declaration with other keys is a parse error, and one per context checks each binding against its own', () => {
  assert.throws(() => parse('boundary Order(a)\nboundary Order(a, b)\n'), /boundary Order is defined twice at the top level \(first on line 1\); a boundary is defined once outside any context \(line 2\)/);
  const two = 'context A {\n  boundary Order(a)\n  user -> place(id) in Order(x, y) --[default]--> [order-placed { id }]\n}\ncontext B {\n  boundary Order(a, b)\n  user -> ship(id) in Order(x, y) --[default]--> [order-shipped { id }]\n}\n';
  assert.deepEqual(messages(two), ['Command "user -> place" binds boundary Order with 2 arguments, but Order declares 1 key']);
});

test('an undeclared boundary keeps only unknown-boundary', () => {
  const found = check(parse('user -> place(id) in Ghost(x) --[default]--> [order-placed { id }]\n'));
  assert.deepEqual(found.filter((f) => f.rule.includes('boundary')).map((f) => f.rule), ['unknown-boundary']);
});

test('a shared command (#62) is checked on each declaration line', () => {
  const text = `${ORDER}user -> place(a, b) in Order(a, b) --[default]--> [order-placed { a }]\nadmin -> place(a) in Order(a) --[default]--> [order-placed { a }]\n`;
  assert.deepEqual(arity(text).map((f) => [f.line, f.message]), [[3, 'Command "admin -> place" binds boundary Order with 1 argument, but Order declares 2 keys']]);
});

test('US2: a keyless boundary bound with empty parentheses is valid', () => {
  const g = 'boundary Global()\n';
  assert.deepEqual(messages(`${g}user -> reset() in Global() --[default]--> [reset-done { }]\n`), []);
  assert.deepEqual(messages(`${g}user -> reset(id) in Global(id) --[default]--> [reset-done { id }]\n`), ['Command "user -> reset" binds boundary Global with 1 argument, but Global declares 0 keys']);
});

test('the catalogue example pair: bad gives only boundary-arity among warn and error findings, good gives none', () => {
  const rule = RULES.find((r) => r.id === 'boundary-arity');
  assert.ok(rule, 'boundary-arity is in the catalogue');
  assert.equal(rule.severity, 'warn');
  assert.equal(rule.category, 'boundary');
  assert.equal(rule.profile, 'core');
  assert.match(rule.example.bad, /^\/\/ counterexample\n/);
  const loud = (text) => check(parse(text), { profile: 'slicerm' }).filter((f) => f.severity !== 'info').map((f) => f.rule);
  assert.deepEqual(loud(rule.example.bad), ['boundary-arity']);
  assert.deepEqual(loud(rule.example.good), []);
});

test('US2: no shipped example and no docs eventline block gives a boundary-arity finding', () => {
  const root = path.join(__dirname, '..');
  const texts = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.dsl')).map((f) => [f, fs.readFileSync(path.join(root, 'examples', f), 'utf8')]);
  for (const f of fs.readdirSync(path.join(root, 'docs')).filter((x) => x.endsWith('.md'))) {
    for (const m of fs.readFileSync(path.join(root, 'docs', f), 'utf8').matchAll(/^```[\w-]*\n([\s\S]*?)^```$/gm)) if (!/^\s*\/\/ (fragment|counterexample)/.test(m[1])) texts.push([f, m[1]]);
  }
  let checked = 0;
  for (const [name, text] of texts) {
    let model;
    try { model = parse(text); } catch { continue; }
    checked++;
    assert.deepEqual(check(model).filter((f) => f.rule === 'boundary-arity').map((f) => f.message), [], name);
  }
  assert.ok(checked > 10, `checked ${checked} models`);
});
