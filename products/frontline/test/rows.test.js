// Spec 075 FR-001: the rows the CLI prints come from src/rows.js, so the app can build the same rows without bin/.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { countsOf, screenRows, findingRows, checkRows } from '../src/index.js';
import { open } from '../bin/cli.mjs';
import Formatter from '../bin/output.mjs';
import { here } from './helpers.js';

const fixtures = path.join(here, 'fixtures');
const bin = path.join(here, '..', 'bin', 'frontline-axi.mjs');
const cli = (...args) => spawnSync(process.execPath, [bin, ...args], { cwd: fixtures, encoding: 'utf8' }).stdout;
const fmt = new Formatter('toon');

for (const file of ['billing.dsl', 'twitter-pure.dsl', 'twitter-ui.dsl']) {
  test(`${file}: the shared rows print as frontline-axi's counts, screens and check tables (FR-001)`, () => {
    const r = open(path.join(fixtures, file));
    assert.deepEqual(countsOf(r), JSON.parse(cli(file, '-f', 'json')).counts);
    const { screens, copy, noScreen } = screenRows(r);
    const tables = [fmt.formatOutput('screens', screens, ['name', 'kind', 'used_by', 'parts']), fmt.formatOutput('copy', copy, ['screen', 'trigger']), fmt.formatOutput('no_screen', noScreen, ['name', 'by', 'line'])];
    assert.equal(tables.join('\n'), cli('screens', file));
    const rows = findingRows(r);
    const { checks, checks_passed: passed } = countsOf(r);
    const printed = `check: ${rows.length} finding(s) in ${file}\ncoverage: ${passed} of ${checks} checks pass\n\n${fmt.formatOutput('findings', rows, ['kind', 'severity', 'rule', 'message', 'line'])}`;
    assert.equal(printed, cli('check', file));
    assert.equal(`${printed}\n${fmt.formatOutput('passing', checkRows(r), ['rule', 'message', 'counted', 'line'])}`, cli('check', file, '--all'));
  });
}
