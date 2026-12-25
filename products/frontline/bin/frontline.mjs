#!/usr/bin/env node
// Composition root for the CLI: reads the model, injects eventline's parse and check, prints the report and writes the wireframe.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { frontline } from '../src/index.js';

const require = createRequire(import.meta.url);
const { parse } = require('eventline-axi/parser');
const { check } = require('eventline-axi');

const USAGE = 'usage: frontline <model.dsl> [--out <file.html>]';

// Exit codes as archline's CLI: 1 for the user's input, 74 (EX_IOERR) when a file cannot be read or written.
function fail(message, code) {
  console.error(message);
  process.exit(code);
}

function args(argv) {
  const [model, flag, out, ...rest] = argv;
  if (!model || model.startsWith('-') || rest.length || (flag !== undefined && (flag !== '--out' || !out))) fail(USAGE, 1);
  return { model, out: out || `${path.basename(model).replace(/\.dsl$/, '')}.frontline.html` };
}

function io(what, file, fn) {
  try { return fn(); } catch (e) { return fail(`frontline: cannot ${what} ${file}: ${e.code || e.message}`, 74); }
}

const { model, out } = args(process.argv.slice(2));
const text = io('read', model, () => fs.readFileSync(model, 'utf8'));
let result;
try {
  result = frontline(text, { parse, check, file: path.basename(model), out });
} catch (e) {
  // eventline's parse error carries its line; anything else is a bug and keeps its stack.
  if (typeof e.line !== 'number') throw e;
  fail(`${path.basename(model)}:${e.line}: ${e.message}`, 1);
}
io('write', out, () => fs.writeFileSync(out, result.html));
process.stdout.write(result.report);
