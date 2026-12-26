// Spec 077 FR-002 and FR-003: what the docs page prints comes from the real engine, and every note it adds is true of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from 'frontline-axi';
import { runFrontline } from '../src/lib/frontline.ts';
import { EXAMPLE_ANSWERS, answered, openGaps } from '../src/lib/frontline-gaps.ts';
import { FIRST, checksOf } from '../src/lib/frontline-docs.ts';

const file = new URL('../src/examples/frontline/tool-library.dsl', import.meta.url);
const bin = path.join(path.dirname(fileURLToPath(import.meta.resolve('frontline-axi'))), '../bin/frontline-axi.mjs');
const text = fs.readFileSync(file, 'utf8');
const base = runFrontline(text);
const checks = checksOf(text, base);

test('every check has the engine\'s words, and its example is reported before the fix and not after', () => {
  assert.deepEqual(checks.map((c) => [c.id, c.title, c.why, c.fix]), RULES);
  for (const c of checks) {
    const reported = (r) => r.coverage.find((x) => x.id === c.id).findings;
    assert.deepEqual(reported(base).map((f) => [f.message, f.line]), [[c.finding, c.gap.line]]);
    assert.equal(text.split('\n')[c.gap.line - 1].trim(), c.gap.text);
    // The page's own two instructions, followed by hand.
    const lines = text.split('\n');
    lines.splice(c.now.line - 1, c.verb === 'Add' ? 0 : 1, c.now.text);
    assert.deepEqual(reported(runFrontline(lines.join('\n'))), [], c.id);
    assert.ok(c.note, c.id);
  }
});

test('the suggested line, pasted under its command, makes the suggested screen a stated one', () => {
  const { screen, trigger } = base.copy.find((c) => c.trigger.includes('reportDamage'));
  const kind = (r) => r.screens.find((s) => s.name === screen)?.kind;
  assert.equal(kind(base), 'suggested');
  const at = checks[0].gap.line;
  assert.equal(kind(runFrontline(text.split('\n').toSpliced(at, 0, trigger).join('\n'))), 'stated');
  // An existing screen's name puts it there instead.
  const key = 'unoffered-command:reportDamage';
  const r = runFrontline(answered(text, base, { [key]: EXAMPLE_ANSWERS[key] }));
  assert.equal(kind(r), undefined);
  assert.ok(r.drawn.find((s) => s.name === 'FrontDeskPage').parts.some((p) => p.name === 'reportDamage'));
});

// A small model with one body, and the gaps the engine reports in it.
const gapsIn = (body) => {
  const r = runFrontline(`system S {\n}\nactor Ann { auth: session }\nservice Bot { kind: worker }\ncontext C {\n  boundary T(id)\n${body}\n}\n`);
  assert.equal(r.ok, true, r.message);
  return openGaps(r).map((g) => g.key);
};
const go = (actor, more = '', name = 'go') => `  ${actor} -> ${name}(id: id) in T(id)\n${more}    --[bad]--> reject NO\n    --[default]--> [gone { id }]`;
const view = (more) => `  readmodel V(id: id) = [gone(id)] => { id: id } ${more}`;
const SCREEN = '    @trigger(type=ui, name="Page")\n';

test('note 1: a command with another trigger, run by a policy, or started by a service needs no screen', () => {
  assert.deepEqual(gapsIn(go('Ann')), ['unoffered-command:go']);
  for (const type of ['endpoint', 'cli', 'agent']) assert.deepEqual(gapsIn(go('Ann', `    @trigger(type=${type}, name="x")\n`)), [], type);
  assert.deepEqual(gapsIn(go('Bot')), []);
  assert.deepEqual(gapsIn(`${go('Job')}\n}\nworker Job { concurrency: 4 }\ncontext D {`), [], 'a declared worker');
  assert.deepEqual(gapsIn(go('Someone')), ['unoffered-command:go'], 'a name the model does not declare');
  const send = fs.readFileSync(new URL('../src/examples/frontline/billing.dsl', import.meta.url), 'utf8');
  assert.match(send, /sendReminder/);
  assert.ok(!openGaps(runFrontline(send)).some((g) => g.name === 'sendReminder'), 'a policy runs sendReminder');
});

test('note 2: a read model that says nothing about its reader is listed too, until it has @projection', () => {
  const made = `${go('Ann', SCREEN + '    @front.message(NO="No.")\n')}\n`;
  assert.deepEqual(gapsIn(made + view('')), ['unshown-read-model:V']);
  assert.deepEqual(gapsIn(made + view('@query(returns=one)')), ['unshown-read-model:V']);
  assert.deepEqual(gapsIn(made + view('@projection')), []);
});

test('note 3: a refusal is listed once a screen offers its command', () => {
  assert.deepEqual(gapsIn(go('Ann')), ['unoffered-command:go']);
  assert.deepEqual(gapsIn(go('Ann', SCREEN)), ['unmessaged-refusal:NO']);
  const two = go('Ann', `${SCREEN}    @front.message(NO="No.", LATE="Too late.")\n    --[late]--> reject LATE\n`);
  assert.deepEqual(gapsIn(two), []);
});

test('notes 4 and 5: lists and pages need empty text on a screen, and a dropped code leaves its message behind', () => {
  const made = `${go('Ann', `${SCREEN}    @front.message(NO="No.")\n`)}\n`;
  for (const returns of ['list', 'page']) {
    assert.deepEqual(gapsIn(`${made}${view(`@query(returns=${returns})`)}\n${SCREEN}`), ['list-without-empty:V'], returns);
    assert.deepEqual(gapsIn(made + view(`@query(returns=${returns})`)), ['unshown-read-model:V'], returns);
  }
  assert.deepEqual(gapsIn(go('Ann', `${SCREEN}    @front.message(NO="No.", OLD="Old.")\n`)), ['stale-front-fact:OLD']);
});

test('the first commands run as written on a model, and the last one writes the page it names', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frontline-docs-'));
  try {
    fs.copyFileSync(file, path.join(dir, 'model.dsl'));
    const [counts, check] = FIRST.map((line) => {
      const [npx, yes, name, ...args] = line.split(' ');
      assert.deepEqual([npx, yes, name], ['npx', '-y', 'frontline-axi']);
      return execFileSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8' });
    });
    assert.match(counts, /suggested_screens/);
    for (const c of checks) assert.ok(check.includes(c.finding), c.id);
    assert.match(fs.readFileSync(path.join(dir, 'screens.html'), 'utf8'), /^<!doctype html>/i);
    assert.equal(fs.readFileSync(path.join(dir, 'model.dsl'), 'utf8'), text, 'frontline never changes the model file');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
