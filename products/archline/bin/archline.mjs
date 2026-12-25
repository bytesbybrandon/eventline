#!/usr/bin/env node
// Composition root for the CLI: wires the clock and id ports, the eventline parser, the file system and the file document store.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createArchline, project, importEventlineDsl, encodeDocument, fileDocumentStore, systemClock, uuidv7Ids, serviceError, unexpectedError } from '../src/index.js';

// Exit codes by error kind (spec 006): 1 for the user's input, 74 (EX_IOERR) for a failing service, 70 (EX_SOFTWARE) for a bug.
const EXIT = { BusinessError: 1, ServiceError: 74, UnexpectedError: 70 };
const [,, cmd, ...args] = process.argv;
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const print = (x) => console.log(JSON.stringify(x, null, 2));
// Documents are saved as facts only; style, groupings and counts are derived from their .arch text.
const printDoc = (doc) => print(JSON.parse(encodeDocument(doc)));

function unwrap(r) {
  if (r.ok) return r.value;
  console.error(`${r.error.code}: ${r.error.message}`);
  process.exit(EXIT[r.error.kind]);
}
// Every Node system error (a string code, ENOENT included) is the file system failing, not the user's input.
function fileUnreadable(file, e) {
  if (typeof e?.code !== 'string') throw e;
  return unwrap(serviceError('file-unreadable', `cannot read ${file}: ${e.code}`, { service: 'file-system', operation: 'read', cause: e }));
}
function readText(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (e) { return fileUnreadable(file, e); }
}
// Documents load through the file store (spec 007), translating the model's source with the parser (spec 009 B10); for the
// CLI a missing file is an error, not an empty slot.
const { parse } = createRequire(import.meta.url)('eventline-axi/parser');
const store = fileDocumentStore(fs, { parse });
function readDoc(file) {
  const r = store.load(file);
  if (r.ok && r.value === null) return fileUnreadable(file, { code: 'ENOENT' });
  if (!r.ok && r.error.kind === 'ServiceError') return fileUnreadable(file, r.error.cause);
  return unwrap(r);
}

const usage = `archline commands:
  baseline                                         print a new document
  import-eventline <file.dsl> [--mode <mode>]      print a document drafted from an eventline model
  edit-arch --state <doc.json> --arch <file.arch>  print the document with its architecture text replaced
  view <doc.json>                                  print the architecture graph of a document`;

function main() {
  const archline = createArchline({ clock: systemClock, ids: uuidv7Ids });
  if (cmd === 'baseline') {
    printDoc(archline.initialState());
  } else if (cmd === 'import-eventline' && args[0]) {
    const mode = arg('--mode') || 'eda';
    const draft = unwrap(importEventlineDsl(readText(args[0]), { parse, name: args[0] }));
    printDoc(unwrap(archline.importDraft(unwrap(archline.changeStyle(archline.initialState(), mode)), draft)));
  } else if (cmd === 'edit-arch' && arg('--state') && arg('--arch')) {
    // The .arch text is how choices are made (spec 009); it is refused while it has an error.
    printDoc(unwrap(archline.editArch(readDoc(arg('--state')), readText(arg('--arch')))));
  } else if (cmd === 'view' && args[0]) {
    print(project(readDoc(args[0])));
  } else {
    console.log(usage);
    if (cmd) process.exit(1);
  }
}

try { main(); } catch (e) { unwrap(unexpectedError(e)); }
