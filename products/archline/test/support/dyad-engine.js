// The engine the Dyad harness and the phase 0 tests run on (spec 009): archline's src/index.js, or the entry module that
// ARCHLINE_ENGINE names, which scripts/record-reference.js sets to Dyad's engine. eventline-axi is resolved beside the entry.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const named = process.env.ARCHLINE_ENGINE;
const entry = named ? pathToFileURL(named).href : new URL('../../src/index.js', import.meta.url).href;

export const engine = await import(entry);
export const { parse } = createRequire(entry)('eventline-axi');
// The phase 0 tests were todo on archline's engine until phase 2 adopted Dyad's; a test still waiting names its phase in
// a label that does not start with 'phase 2'.
export const todo = (phase) => (named || phase.startsWith('phase 2') ? false : phase);
// A test changed to an Appendix B item: skipped on a foreign engine, so the recording script still runs the rest on Dyad's.
export const archlineOnly = (item) => (named ? `${item} changes this from Dyad's behavior` : false);
// Read-side helpers for the phase 0 tests, called only inside test bodies.
export const labels = (doc) => engine.project(doc).nodes.map((n) => n.label);
export const count = (doc, re) => labels(doc).filter((l) => re.test(l)).length;
export const messages = (doc, severity) => engine.parseArch(doc.arch, engine.archReferences(doc.draft)).diagnostics.filter((d) => !severity || d.severity === severity).map((d) => d.message);
export const fixture = (name) => fs.readFileSync(new URL(`../fixtures/${name}.dsl`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
