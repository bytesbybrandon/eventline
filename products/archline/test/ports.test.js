// Spec 007: the clock and id ports' contracts over every adapter and double, and the storage wiring of the composition roots.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { systemClock, uuidv7Ids } from '../src/adapters/ports.js';
import { fixedClock, counterIds } from './support/doubles.js';
import { clockContract } from './contracts/clock.js';
import { idsContract } from './contracts/ids.js';

clockContract('systemClock', () => systemClock);
clockContract('fixedClock', () => fixedClock('2026-12-22T10:20:30.000Z'), { fixedAt: '2026-12-22T10:20:30.000Z' });
idsContract('uuidv7Ids', () => uuidv7Ids, { uuidv7: true });
idsContract('counterIds', () => counterIds('e'));

const source = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('spec 007 US2 AC8: the site reaches localStorage only by handing it to the web store', () => {
  const app = source('site/app.js');
  assert.deepEqual(app.match(/localStorage/g), ['localStorage']);
  assert.match(app, /webDocumentStore\(\(\) => localStorage, \{ parse \}\)/);
});

// Spec 009 T045: documents hold the model's source, so every way in decodes with the eventline parser.
test('spec 009 T045: the site and the CLI hand the eventline parser to every decode', () => {
  const app = source('site/app.js');
  assert.match(app, /const parse = window\.eventline\?\.parse;/);
  assert.match(app, /decodeShare\(h, \{ parse \}\)/);
  assert.match(app, /decodeDocument\(await f\.text\(\), \{ parse \}\)/);
  assert.match(source('bin/archline.mjs'), /fileDocumentStore\(fs, \{ parse \}\)/);
});

test('spec 007 US2 AC8: the CLI reads documents only through the file store', () => {
  const bin = source('bin/archline.mjs');
  assert.doesNotMatch(bin, /decodeDocument/);
  assert.match(bin, /fileDocumentStore\(fs, \{ parse \}\)/);
});

test('spec 010 FR-007: the app reaches localStorage only by handing it to the web store', () => {
  const app = source('app/src/lib/persistence.ts');
  assert.deepEqual(app.match(/localStorage/g), ['localStorage']);
  assert.match(app, /webDocumentStore\(\(\) => localStorage, \{ parse \}\)/);
});

test('spec 010 FR-006: the app hands the eventline parser to the import and every decode', () => {
  const lib = source('app/src/lib/archline.ts');
  assert.match(lib, /importEventlineDsl\(text, \{ parse, name \}\)/);
  assert.match(lib, /decodeEngineDocument\(text, \{ parse \}\)/);
  assert.match(lib, /decodeEngineShare\(hash, \{ parse \}\)/);
});
