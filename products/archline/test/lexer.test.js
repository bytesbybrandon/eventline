// The .arch lexer: comments, quoted names and blocks, and each way a statement's shape can be wrong.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, statements, shape, list } from '../src/domain/arch/lexer.js';

const shaped = (text) => statements(text).statements.map(shape);
const message = (text) => shaped(text).find((s) => !s.ok)?.message;

test('comments read as spaces and keep their line breaks; a quoted name keeps escaped quotes', () => {
  const { tokens, errors } = tokenize('a // x\n/* one\ntwo */ b "q\\"x" c');
  assert.deepEqual(errors, []);
  assert.deepEqual(tokens.map((t) => t.v ?? t.t), ['a', 'nl', 'nl', 'b', 'q"x', 'c']);
  assert.equal(tokens.at(-1).line, 3);
});

test('an unclosed comment or quoted name is an error on its line', () => {
  assert.deepEqual(tokenize('a\n/* open').errors, [{ line: 2, message: 'This /* comment is never closed with */' }]);
  assert.deepEqual(tokenize('"open\nb').errors, [{ line: 1, message: 'This quoted name is never closed with "' }]);
});

test('a block may span lines, and its entries are key: value lists', () => {
  const [s] = shaped('group G {\n  services: A, B;\n  kind: x\n}');
  assert.deepEqual([s.ok, s.keyword, s.line, s.endLine, [...s.block]], [true, 'group', 1, 4, [['services', ['A', 'B']], ['kind', ['x']]]]);
});

test('each way a statement is shaped wrong has its own message', () => {
  assert.equal(message('{ a }'), 'A statement starts with a keyword, not "{"');
  assert.equal(message('group G }'), 'This } has no { to close');
  assert.equal(message('group G { services: A'), 'This { block is never closed with }');
  assert.equal(message('group G { a: { b } }'), 'Blocks cannot be nested');
  assert.equal(message('group G { services: A } x'), 'Nothing can follow the } that closes a block');
  assert.equal(message('group G { services A }'), 'A block holds key: value pairs, such as services: A, B');
  assert.equal(message('group G { services: A; services: B }'), 'services is written twice in this block');
  assert.equal(message('group G { services: A B }'), 'Separate names with commas, found "B"');
});

test('a list of names: commas between, none at the end', () => {
  const toks = (text) => tokenize(text).tokens;
  assert.deepEqual(list(toks('A, "B c"')), { ok: true, value: ['A', 'B c'] });
  assert.deepEqual(list(toks(', A')), { ok: false, message: 'Expected a name, found ","' });
  assert.deepEqual(list(toks('A,')), { ok: false, message: 'A list cannot end with a comma' });
});
