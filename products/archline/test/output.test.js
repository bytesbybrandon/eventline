// Spec 013 FR-014: bin/output.mjs prints what eventline-axi's lib/output.js prints, except an absent text cell.
import test from 'node:test';
import assert from 'node:assert/strict';
import Formatter from '../bin/output.mjs';

const rows = [{ a: 'x', b: 'one, two' }, { a: 'say "hi"', b: null }];

test('FR-014: TOON tables quote commas and quotes, leave absent cells empty, and say 0 results when empty', () => {
  const f = new Formatter();
  assert.equal(f.formatOutput('t', rows, ['a', 'b']), 't[2]{a,b}:\n  x,"one, two"\n  "say ""hi""",\n');
  assert.equal(f.formatOutput('t', rows), 't[2]{a,b}:\n  x,"one, two"\n  "say ""hi""",\n');
  assert.equal(f.formatOutput('t', []), 't: 0 results\n');
  assert.equal(f.toon('t', null), 't: 0 results\n');
  assert.equal(f.toon('t', [{ a: 'line\nbreak' }]), 't[1]{a}:\n  "line\nbreak"\n');
});

test('FR-014: text tables print one unindented line per row, an absent cell as nothing, and (empty) when empty', () => {
  const f = new Formatter('text');
  assert.equal(f.formatOutput('t', rows, ['a', 'b']), 't:\na: x, b: one, two\na: say "hi", b: \n');
  assert.equal(f.formatOutput('t', [{ a: undefined }]), 't:\na: \n');
  assert.equal(f.formatOutput('t', []), 't: (empty)\n');
});

test('FR-014: objects print as indented lines in TOON, one line in text, and indented JSON', () => {
  const data = { x: 1, y: null };
  assert.equal(new Formatter().formatObject('o', data), 'o:\n  x: 1\n  y: null\n');
  assert.equal(new Formatter('text').formatObject('o', data), 'o:\nx: 1, y: \n');
  assert.equal(new Formatter('json').formatObject('o', data), '{\n  "x": 1,\n  "y": null\n}\n');
  assert.equal(new Formatter('json').formatOutput('t', rows), JSON.stringify(rows, null, 2) + '\n');
});
