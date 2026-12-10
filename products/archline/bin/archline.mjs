#!/usr/bin/env node
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createBaseline, reduce, replay } from '../src/model.js';
import { importEventlineDsl } from '../src/import-eventline.js';

const require = createRequire(import.meta.url);
const { parse } = require('eventline-axi');
const [,, cmd, ...args] = process.argv;

function arg(name) { const i = args.indexOf(name); return i >= 0 ? args[i+1] : null; }
function read(file) { return fs.readFileSync(file, 'utf8'); }

if (cmd === 'baseline') {
  console.log(JSON.stringify(createBaseline(), null, 2));
} else if (cmd === 'import-eventline') {
  const file = args[0];
  if (!file) throw new Error('usage: archline import-eventline <file.dsl>');
  console.log(JSON.stringify(importEventlineDsl(read(file), { name: file, parse }), null, 2));
} else if (cmd === 'apply') {
  const stateFile = arg('--state');
  const name = arg('--event');
  const params = JSON.parse(arg('--params') || '{}');
  if (!stateFile || !name) throw new Error('usage: archline apply --state state.json --event name --params "{}"');
  const state = JSON.parse(read(stateFile));
  console.log(JSON.stringify(reduce(state, { name, params, id: `evt-${Date.now()}`, at: new Date().toISOString() }), null, 2));
} else {
  console.log(`archline commands:\n  baseline\n  import-eventline <file.dsl>\n  apply --state state.json --event <name> --params '<json>'`);
}
