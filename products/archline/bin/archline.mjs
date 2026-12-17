#!/usr/bin/env node
// Composition root for the CLI: wires the clock and id ports, the eventline parser and the file system.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createArchline, project, importEventlineDsl, decodeDocument, encodeDocument, systemClock, uuidv7Ids } from '../src/index.js';

const { parse } = createRequire(import.meta.url)('eventline-axi');
const archline = createArchline({ clock: systemClock, ids: uuidv7Ids });
const [,, cmd, ...args] = process.argv;
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const print = (x) => console.log(JSON.stringify(x, null, 2));
// Documents are saved as facts only; style, groupings and counts are derived from their .arch text.
const printDoc = (doc) => print(JSON.parse(encodeDocument(doc)));

function unwrap(r) {
  if (r.ok) return r.value;
  console.error(`${r.error.code}: ${r.error.message}`);
  process.exit(1);
}
const readDoc = (file) => unwrap(decodeDocument(fs.readFileSync(file, 'utf8')));

const usage = `archline commands:
  baseline                                         print a new document
  import-eventline <file.dsl> [--mode <mode>]      print a document drafted from an eventline model
  apply --state <doc.json> --event <name> --params '<json>'   print the document with one requirement recorded
  view <doc.json>                                  print the architecture graph of a document`;

if (cmd === 'baseline') {
  printDoc(archline.initialState());
} else if (cmd === 'import-eventline' && args[0]) {
  const mode = arg('--mode') || 'eda';
  const draft = unwrap(importEventlineDsl(fs.readFileSync(args[0], 'utf8'), { parse, name: args[0] }));
  printDoc(unwrap(archline.importDraft(unwrap(archline.changeStyle(archline.initialState(), mode)), draft)));
} else if (cmd === 'apply' && arg('--state') && arg('--event')) {
  let params;
  try { params = JSON.parse(arg('--params') || '{}'); } catch (e) { console.error(`params-invalid: ${e.message}`); process.exit(1); }
  printDoc(unwrap(archline.recordRequirement(readDoc(arg('--state')), { name: arg('--event'), params })));
} else if (cmd === 'view' && args[0]) {
  print(project(readDoc(args[0])));
} else {
  console.log(usage);
  if (cmd) process.exit(1);
}
