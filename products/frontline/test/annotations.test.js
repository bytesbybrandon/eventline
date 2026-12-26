// Spec 079 FR-024: the data editors offer is what frontline's own rules read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import eventline from 'eventline-axi';
import { ANNOTATIONS } from 'frontline-axi/annotations';
import { frontline } from '../src/index.js';

const WRITTEN = { refusals: 'TAKEN="Someone has it."', text: 'None yet.' };
const model = { command: (a) => `u -> take(id) ${a}\n  --[id]--> reject TAKEN\n  --[default]--> [taken-it { id }]\n`, view: (a) => `readmodel V(id) = [taken-it*(id)] => { id } ${a}\n` };

test('each form, with its place filled, is one frontline reads without a finding', () => {
  for (const a of ANNOTATIONS) {
    for (const on of a.on) {
      const written = `@${a.namespace}.${a.name}${a.form.replace('|', WRITTEN[a.values])}`;
      const { overlay, findings } = frontline(model[on](written), eventline);
      assert.deepEqual(findings.filter((f) => f.message.includes('@front')), [], written);
      assert.ok(JSON.stringify(overlay).includes(a.values === 'refusals' ? 'Someone has it.' : 'None yet.'), written);
    }
  }
});

test('the file is data: it imports nothing', () => {
  assert.doesNotMatch(readFileSync(new URL('../src/annotations.js', import.meta.url), 'utf8'), /^\s*import\b|\bimport\s*\(|\brequire\s*\(/m);
});
