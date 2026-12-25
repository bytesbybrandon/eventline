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
  'ARCHLINE-AXI.md',
  'PERFORMANCE-STANDARDS.md',
  'docs/architecture/README.md',
  'docs/design/EVENT-MODEL.md',
  'docs/design/archline-extension.md',
  ...fs.readdirSync(new URL('docs/guardrails/', root)).filter((f) => f.endsWith('.md')).map((f) => `docs/guardrails/${f}`),
];
const STALE = ['bin/archline.mjs', 'fileDocumentStore', 'RecordRequirement', 'requirement event', 'src/kernel', 'apply --state', 'format version 5', 'version 6', 'specs/001-dyad-engine', '\u2014'];

test('docs: the durable docs name nothing the engine removed', () => {
  const found = DOCS.flatMap((p) => (fs.existsSync(new URL(p, root)) ? STALE.filter((s) => read(p).includes(s)).map((s) => `${p}: ${s}`) : [`${p}: missing`]));
  assert.deepEqual(found, []);
});

test('docs: every CLI command the README and ARCHLINE-AXI.md show exists', () => {
  const help = spawnSync(process.execPath, [fileURLToPath(new URL('bin/archline-axi.mjs', root)), 'help'], { encoding: 'utf8' }).stdout;
  const known = new Set([...help.matchAll(/^ {2}archline-axi ([a-z-]+)/gm)].map((m) => m[1]));
  const shown = ['README.md', 'ARCHLINE-AXI.md'].flatMap((p) => [...read(p).matchAll(/(?:npx |bin\/)archline-axi(?:\.mjs)? (?!<)([a-z]+)\b(?![./])/g)].map((m) => m[1]));
  assert.ok(shown.length > 0);
  assert.deepEqual(shown.filter((c) => !known.has(c)), []);
});
