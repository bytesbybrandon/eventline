'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { stripComments } = require('../scripts/strip-comments');

const same = (src) => assert.equal(stripComments(src), src);

test('strings keep // and /* in single and double quotes, with escaped quotes', () => {
  same("const a = 'x // y /* z';\nconst b = \"p // q */\";\nconst c = 'it\\'s // here';\nconst d = \"say \\\"/*\\\" //\";\n");
});

test('URLs in strings and template literals stay', () => {
  same("const DOCS = 'https://bytesbybrandon.github.io/eventline/docs/rules/#';\nconst s = `<svg xmlns=\"http://www.w3.org/2000/svg\">`;\n");
});

test('template literals with nested ${ } keep their content, including } and ` inside the nested expression', () => {
  same('const t = `a ${x ? "}" : `in ${y} // not` } /* kept */ b`;\n');
  same('const u = `${ { k: 1 }.k } // still text`;\n');
  same('const v = `line one\n\n    indented // text\n`;\n');
});

test('regular expressions after ( , = ! && return and } are copied whole', () => {
  same('f(/a\\/\\/b/g, /[/*]/);\n');
  same('const r = /\\/\\*/;\nconst n = !/x\\/\\//.test(s) && /y/.test(s);\n');
  same('function g() { return /\\/\\/+/.source; }\n');
  same('if (a) {}\n/[//]/.test(s);\n');
});

test('a regular expression containing */ stays, as IDENT in lib/parser.js does', () => {
  same('const IDENT = /[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/y;\n');
  assert.equal(stripComments('const IDENT = /[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/y; // id\n'), 'const IDENT = /[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/y;\n');
});

test('division after an identifier, a number, ) and ] is not read as a regular expression', () => {
  assert.equal(stripComments('const h = w / 2 / scale; // half\nconst m = (a + b) / c[0] / 4;\n'), 'const h = w / 2 / scale;\nconst m = (a + b) / c[0] / 4;\n');
});

test('after ) a / is division, the documented reading', () => {
  same('const q = (a) / b / (c);\n');
});

test('a trailing line comment goes and its line keeps the code without trailing space', () => {
  assert.equal(stripComments('foo(); // why\nbar();\n'), 'foo();\nbar();\n');
});

test('a comment-only line is dropped, a blank line with no comment stays', () => {
  assert.equal(stripComments('a();\n  // only a comment\n\nb();\n'), 'a();\n\nb();\n');
  assert.equal(stripComments('/**\n * Doc.\n */\nfunction f() {}\n'), 'function f() {}\n');
});

test('an inline block comment leaves one space', () => {
  assert.equal(stripComments('a/*x*/b;\n'), 'a b;\n');
  assert.equal(stripComments('call(1, /* two */ 2);\n'), 'call(1,   2);\n');
});

test('a multi-line block comment sharing lines with code leaves one newline', () => {
  assert.equal(stripComments('x = 1; /* start\n end */ y = 2;\n'), 'x = 1;\n y = 2;\n');
});

test('unterminated input throws an error naming the position', () => {
  for (const src of ["const a = 'open;\n", 'const t = `open', 'const r = /open\n', 'a(); /* open', 'const t = `${ x `', 'const t = `${ x']) {
    assert.throws(() => stripComments(src), /unterminated .* at offset \d+/, src);
  }
});

test('input containing a NUL character throws', () => {
  assert.throws(() => stripComments('a\0b'), /NUL/);
});

test('indent: true drops indentation outside literals and keeps it inside template literals and strings', () => {
  const src = 'function f(a) {\n  if (a) {\n\t\treturn `x\n    kept ${a}\n  too`;\n  }\n  return \'  s\';\n}\n';
  assert.equal(stripComments(src, { indent: true }), 'function f(a) {\nif (a) {\nreturn `x\n    kept ${a}\n  too`;\n}\nreturn \'  s\';\n}\n');
  assert.equal(stripComments(src), src);
});

test('indent: true removes no line that comment stripping alone keeps', () => {
  const src = '  const a = 1; // one\n    /* two\n       lines */\n  const b = /  x/;\n';
  const out = stripComments(src, { indent: true });
  assert.equal(out, 'const a = 1;\nconst b = /  x/;\n');
  assert.equal(stripComments(src).split('\n').length, out.split('\n').length);
});
