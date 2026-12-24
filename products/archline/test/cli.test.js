import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/archline.mjs', import.meta.url));
const run = (...a) => execFileSync(process.execPath, [bin, ...a], { encoding: 'utf8' });

test('cli: import, edit-arch and view round-trip through files as format 7 documents', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  const doc = path.join(dir, 'doc.json');
  fs.writeFileSync(doc, run('import-eventline', fileURLToPath(new URL('./fixtures/twitter-pure.dsl', import.meta.url))));
  const arch = path.join(dir, 'choices.arch');
  fs.writeFileSync(arch, `${JSON.parse(fs.readFileSync(doc, 'utf8')).arch}zones 3\n`);
  const next = path.join(dir, 'next.json');
  fs.writeFileSync(next, run('edit-arch', '--state', doc, '--arch', arch));
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(next, 'utf8'))), ['version', 'arch', 'source', 'positions', 'history']);
  const view = JSON.parse(run('view', next));
  assert.equal(view.groups.filter((g) => g.kind === 'zone').length, 3);
  assert.equal(view.timeline.length, 1);
  assert.equal(view.timeline[0].name, 'architecture-text-edited');
  fs.rmSync(dir, { recursive: true });
});

test('cli: a business rejection exits 1 with its code', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  const doc = path.join(dir, 'doc.json');
  fs.writeFileSync(doc, run('baseline'));
  const arch = path.join(dir, 'bad.arch');
  fs.writeFileSync(arch, 'arch 1\nstyle mesh\n');
  const r = spawnSync(process.execPath, [bin, 'edit-arch', '--state', doc, '--arch', arch], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^arch-invalid: line 2: /);
  fs.rmSync(dir, { recursive: true });
});

test('cli: apply is gone with Requirements and prints the usage', () => {
  const r = spawnSync(process.execPath, [bin, 'apply', '--state', 'x', '--event', 'architecture-users-grown'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /edit-arch --state <doc.json> --arch <file.arch>/);
  assert.doesNotMatch(r.stdout, /apply/);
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

const spawn = (args, nodeArgs = []) => spawnSync(process.execPath, [...nodeArgs, bin, ...args], { encoding: 'utf8' });
const noStack = (s) => assert.doesNotMatch(s, /\n\s+at /);

test('spec 006 US1: a missing file exits 74 with file-unreadable and no stack trace, for every command that reads one', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  const missing = path.join(dir, 'missing.json');
  for (const args of [['view', missing], ['edit-arch', '--state', missing, '--arch', missing], ['import-eventline', missing]]) {
    const r = spawn(args);
    assert.equal(r.status, 74, args[0]);
    assert.equal(r.stderr, `file-unreadable: cannot read ${missing}: ENOENT\n`, args[0]);
    noStack(r.stderr);
    assert.equal(r.stdout, '');
  }
  fs.rmSync(dir, { recursive: true });
});

test('spec 006 US1: a directory as the path exits 74 with EISDIR', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-'));
  for (const args of [['view', dir], ['import-eventline', dir]]) {
    const r = spawn(args);
    assert.equal(r.status, 74, args[0]);
    assert.equal(r.stderr, `file-unreadable: cannot read ${dir}: EISDIR\n`, args[0]);
  }
  fs.rmSync(dir, { recursive: true });
});

test('spec 006 US1: a throw no adapter expected exits 70 with the unexpected line and nothing on stdout', () => {
  const hook = 'data:text/javascript,console.log=()=>{throw new TypeError("boom")}';
  const r = spawn(['baseline'], ['--import', hook]);
  assert.equal(r.status, 70);
  assert.equal(r.stderr, 'unexpected: archline hit an unexpected error: boom\n');
  assert.equal(r.stdout, '');
});
