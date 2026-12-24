// Spec 009 FR-027: the durable docs describe the engine on main, not Requirements, older formats or the old CLI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const DOCS = [
  'README.md',
  'PERFORMANCE-STANDARDS.md',
  'docs/architecture/README.md',
  'docs/design/EVENT-MODEL.md',
  'docs/design/archline-extension.md',
  ...fs.readdirSync(new URL('docs/guardrails/', root)).filter((f) => f.endsWith('.md')).map((f) => `docs/guardrails/${f}`),
];
const STALE = ['RecordRequirement', 'requirement event', 'requirements recorded', 'src/kernel', 'apply --state', 'format version 5', 'version 6', 'specs/001-dyad-engine', '\u2014'];

test('docs: the durable docs name nothing the engine removed', () => {
  const found = DOCS.flatMap((p) => (fs.existsSync(new URL(p, root)) ? STALE.filter((s) => read(p).includes(s)).map((s) => `${p}: ${s}`) : [`${p}: missing`]));
  assert.deepEqual(found, []);
});

test('docs: every CLI command the README shows exists', () => {
  const help = spawnSync(process.execPath, [fileURLToPath(new URL('bin/archline.mjs', root))], { encoding: 'utf8' }).stdout;
  const known = new Set([...help.matchAll(/^ {2}([a-z-]+)/gm)].map((m) => m[1]));
  const shown = [...read('README.md').matchAll(/archline\.mjs ([a-z-]+)/g)].map((m) => m[1]);
  assert.ok(shown.length > 0);
  assert.deepEqual(shown.filter((c) => !known.has(c)), []);
});
