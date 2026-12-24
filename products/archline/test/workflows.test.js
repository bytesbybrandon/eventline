// Issue #268: workflowsOf finds which steps need an undo without walking every path, so a deep diamond finishes, and every
// fixture gives the workflows it gave before (pinned in golden/workflows.json, recorded before the change).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dsl, draftOf } from './support/archline.js';
import { workflowsOf, reactionsOf } from '../src/domain/flow.js';
import { commandsOf } from '../src/domain/load.js';

const fixtures = fs.readdirSync(new URL('./fixtures/', import.meta.url)).filter((f) => f.endsWith('.dsl')).sort();
const recordFixtures = () => Object.fromEntries(fixtures.map((f) => {
  const { draft } = draftOf(dsl(f));
  return [f, workflowsOf({ services: draft.services || [], commands: commandsOf(draft), reactions: reactionsOf(draft) }, [], [])];
}));
// A cycle with a link that crosses off it, a cycle nothing crosses from, an undo command and a step meant to stand, with and without a shared store.
const link = (from, to) => ({ event: `${from}Done`, by: `on${from}`, worker: `w:${from}:${to}`, from, to });
const cyclic = {
  services: [{ key: 'one', label: 'One', commands: ['x'] }, { key: 'two', label: 'Two', commands: ['a', 'b', 'undoA', 'd', 'e'] }, { key: 'three', label: 'Three', commands: ['c'] }],
  commands: ['x', 'a', 'b', 'undoA', 'c', 'd', 'e', 'core'].map((name) => ({ name })),
  reactions: [link('x', 'a'), link('a', 'b'), link('b', 'a'), link('b', 'c'), link('b', 'undoA'), link('c', 'core'), link('a', 'a'), link('a', 'd'), link('d', 'e'), link('e', 'd')],
};
const undos = [{ command: 'A', by: 'undoa' }, { command: 'c', by: null }];
const cases = () => ({
  cyclic: workflowsOf(cyclic, [], undos),
  'cyclic, two and three share a store': workflowsOf(cyclic, [{ id: 'g', share: 'store', services: ['two', 'three'] }, { id: 'h', share: 'deployment', services: ['one'] }], undos),
});
const recordAll = () => ({ ...recordFixtures(), cases: cases() });
const golden = new URL('./golden/workflows.json', import.meta.url);
if (process.env.UPDATE_GOLDEN) fs.writeFileSync(golden, JSON.stringify(recordAll(), null, 2) + '\n');

test('every fixture and case gives the workflows it gave before', () => {
  assert.deepEqual(recordAll(), JSON.parse(fs.readFileSync(golden, 'utf8')));
});

// s in one service sends n0; n0 fans out to a0, b0 and c0, which all send n1, and so on to n20, all in a second service.
// Nothing after n0 crosses, so the old walk tried all 3^20 paths from n0, and again from every later step.
const diamond = (depth) => {
  const reactions = [link('s', 'n0')];
  const deep = [];
  for (let i = 0; i < depth; i++) {
    deep.push(`n${i}`);
    for (const side of ['a', 'b', 'c']) {
      deep.push(`${side}${i}`);
      reactions.push(link(`n${i}`, `${side}${i}`), link(`${side}${i}`, `n${i + 1}`));
    }
  }
  deep.push(`n${depth}`);
  const services = [{ key: 'one', label: 'One', commands: ['s'] }, { key: 'two', label: 'Two', commands: deep }];
  return { services, commands: ['s', ...deep].map((name) => ({ name })), reactions };
};

test('a diamond of depth 20 finishes, with only the first step needing an undo', () => {
  const code = `import { workflowsOf } from ${JSON.stringify(new URL('../src/domain/flow.js', import.meta.url).href)};
    const m = ${JSON.stringify(diamond(20))};
    console.log(JSON.stringify(workflowsOf(m, [], [])));`;
  // A child process, so the old exponential walk fails on the time limit instead of hanging the run.
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 5000 });
  assert.equal(run.signal, null, 'workflowsOf did not finish in 5 s');
  assert.equal(run.status, 0, run.stderr);
  const [flow, ...rest] = JSON.parse(run.stdout);
  assert.equal(rest.length, 0);
  assert.equal(flow.name, 's');
  assert.equal(flow.steps.length, 82);
  assert.deepEqual(flow.steps.filter((s) => s.needsUndo).map((s) => s.command), ['s']);
});
