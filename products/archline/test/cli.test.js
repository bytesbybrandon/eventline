import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/archline.mjs', import.meta.url));
const run = (...a) => execFileSync(process.execPath, [bin, ...a], { encoding: 'utf8' });

test('cli: import, apply and view round-trip through files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  const doc = path.join(dir, 'doc.json');
  fs.writeFileSync(doc, run('import-eventline', fileURLToPath(new URL('./fixtures/twitter-pure.dsl', import.meta.url))));
  const next = path.join(dir, 'next.json');
  fs.writeFileSync(next, run('apply', '--state', doc, '--event', 'architecture-users-grown', '--params', '{"from_rps":20,"to_rps":800}'));
  const view = JSON.parse(run('view', next));
  assert(view.nodes.some((n) => n.kind === 'lb'));
  assert.equal(view.timeline.length, 1);
  fs.rmSync(dir, { recursive: true });
});

test('cli: a business rejection exits 1 with its code', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  const doc = path.join(dir, 'doc.json');
  fs.writeFileSync(doc, run('baseline'));
  const r = spawnSync(process.execPath, [bin, 'apply', '--state', doc, '--event', 'nope'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /requirement-unknown/);
  fs.rmSync(dir, { recursive: true });
});

test('cli: a document of another version is refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  const doc = path.join(dir, 'doc.json');
  fs.writeFileSync(doc, JSON.stringify({ ...JSON.parse(run('baseline')), version: 4 }));
  const r = spawnSync(process.execPath, [bin, 'view', doc], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /document-version-unsupported/);
  fs.rmSync(dir, { recursive: true });
});
