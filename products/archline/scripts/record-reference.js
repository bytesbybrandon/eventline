// Records an engine's behavior on the scenarios of spec 009 Appendix C, then runs the phase 0 tests on it.
// Run: node scripts/record-reference.js --engine <dir>
//   <dir> is a clean git checkout of an engine folder, such as Dyad's src/engine. It is copied into a scratch folder outside
//   the workspace, beside eventline-axi and @productline/kernel installed from the npm registry at the pins below, so npm
//   cannot link the workspace source. The recording goes to test/golden/dyad-<commit>.json.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dyadApi } from '../test/support/dyad-api.js';
import { scenarios } from '../test/support/dyad-scenarios.js';
import { record } from '../test/support/dyad-normalize.js';

const PINS = { 'eventline-axi': '1.28.1', '@productline/kernel': '0.1.2' };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = path.join(ROOT, 'test', 'fixtures-1.28');
const TESTS = path.join(ROOT, 'test', 'dyad');

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

function engineDir(argv) {
  const at = argv.indexOf('--engine');
  if (at < 0 || !argv[at + 1]) throw new Error('usage: node scripts/record-reference.js --engine <dir>');
  const dir = path.resolve(argv[at + 1]);
  if (git(dir, 'status', '--porcelain', '--', '.')) throw new Error(`${dir} has uncommitted changes; record a commit`);
  return dir;
}

// The scratch folder: the engine under engine/, the pinned packages from the registry under node_modules/.
function scratch(dir) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'archline-reference-'));
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ private: true, type: 'module', dependencies: PINS }));
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', '--registry=https://registry.npmjs.org/'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  fs.cpSync(dir, path.join(root, 'engine'), { recursive: true });
  return root;
}

const fixture = (name) => fs.readFileSync(path.join(FIXTURES, `${name}.dsl`), 'utf8').replace(/\r\n/g, '\n');
const versionOf = (req, name) => req(`${name}/package.json`).version;

async function recordIn(root) {
  const entry = path.join(root, 'engine', 'index.js');
  const engine = await import(pathToFileURL(entry).href);
  const req = createRequire(path.join(root, 'package.json'));
  const { parse } = req('eventline-axi');
  const once = () => record(engine, scenarios(dyadApi(engine, parse), fixture));
  const first = once();
  assert.deepEqual(once(), first, 'two recordings differ');
  return { entry, first, versions: { eventline: versionOf(req, 'eventline-axi'), kernel: versionOf(req, '@productline/kernel') } };
}

// The phase 0 tests, run as real tests on the recorded engine.
function runTests(entry) {
  const files = fs.readdirSync(TESTS).filter((f) => f.endsWith('.test.js')).map((f) => path.join(TESTS, f));
  if (!files.length) return;
  const run = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', env: { ...process.env, ARCHLINE_ENGINE: entry } });
  if (run.status !== 0) throw new Error('phase 0 tests failed on the recorded engine');
}

async function main() {
  const dir = engineDir(process.argv);
  const commit = git(dir, 'rev-parse', '--short', 'HEAD');
  const root = scratch(dir);
  try {
    const { entry, first, versions } = await recordIn(root);
    const command = `node scripts/record-reference.js --engine <dyad>/${git(dir, 'rev-parse', '--show-prefix').replace(/\/$/, '')}`;
    const out = path.join(ROOT, 'test', 'golden', `dyad-${commit}.json`);
    fs.writeFileSync(out, JSON.stringify({ meta: { commit, ...versions, command }, scenarios: first }, null, 2) + '\n');
    console.log(`recorded ${Object.keys(first).length} scenarios to ${path.relative(ROOT, out)}`);
    runTests(entry);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

await main();
