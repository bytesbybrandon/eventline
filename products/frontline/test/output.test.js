// Spec 073 FR-015: bin/output.mjs is a byte copy of archline-axi's bin/output.mjs, so the two AXIs print TOON alike.
// The cases below are archline-axi's (its spec 013 FR-014); sharing one encoder is the C5 follow-up of spec 073.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Formatter, { scalar } from '../bin/output.mjs';

test('FR-015: bin/output.mjs has the same bytes as archline-axi\'s, read as files', () => {
  const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url));
  assert.ok(read('../bin/output.mjs').equals(read('../../archline/bin/output.mjs')));
});
const rows = [{ a: 'x', b: 'one, two' }, { a: 'say "hi"', b: null }];

test('FR-014: TOON tables quote and escape strings by the TOON rules, leave absent cells empty, and say 0 results when empty', () => {
  const f = new Formatter();
  assert.equal(f.formatOutput('t', rows, ['a', 'b']), 't[2]{a,b}:\n  x,"one, two"\n  "say \\"hi\\"",\n');
  assert.equal(f.formatOutput('t', rows), 't[2]{a,b}:\n  x,"one, two"\n  "say \\"hi\\"",\n');
  assert.equal(f.formatOutput('t', []), 't: 0 results\n');
  assert.equal(f.toon('t', null), 't: 0 results\n');
  assert.equal(f.toon('t', [{ a: 'line\nbreak' }]), 't[1]{a}:\n  "line\\nbreak"\n');
});

test('FR-014: a string TOON would read as another value, a key or a list item is quoted; numbers and booleans are not', () => {
  for (const s of ['', ' x', 'x ', 'true', 'null', '200', '-1.5', '1e3', '-x', 'b:bus', 'a[1]', '{x}']) assert.match(scalar(s), /^".*"$/, JSON.stringify(s));
  assert.equal(scalar('back\\slash'), '"back\\\\slash"');
  assert.equal(scalar('tab\there'), '"tab\\there"');
  assert.equal(scalar('cr\rlf'), '"cr\\rlf"');
  for (const s of ['API Gateway', '2.2k rps', 'up to 3x', "archline's app"]) assert.equal(scalar(s), s);
  assert.deepEqual([scalar(200), scalar(true), scalar(null), scalar(undefined)], ['200', 'true', 'null', 'undefined']);
});

test('FR-014: text tables print one unindented line per row, an absent cell as nothing, and (empty) when empty', () => {
  const f = new Formatter('text');
  assert.equal(f.formatOutput('t', rows, ['a', 'b']), 't:\na: x, b: one, two\na: say "hi", b: \n');
  assert.equal(f.formatOutput('t', [{ a: undefined }]), 't:\na: \n');
  assert.equal(f.formatOutput('t', []), 't: (empty)\n');
});

test('FR-014: objects print as indented lines in TOON, one line in text, and indented JSON', () => {
  const data = { x: 1, y: null, z: 'a: b' };
  assert.equal(new Formatter().formatObject('o', data), 'o:\n  x: 1\n  y: null\n  z: "a: b"\n');
  assert.equal(new Formatter('text').formatObject('o', data), 'o:\nx: 1, y: , z: a: b\n');
  assert.equal(new Formatter('json').formatObject('o', data), '{\n  "x": 1,\n  "y": null,\n  "z": "a: b"\n}\n');
  assert.equal(new Formatter('json').formatOutput('t', rows), JSON.stringify(rows, null, 2) + '\n');
});
