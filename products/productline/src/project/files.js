// Files and archline's saved document (spec 069 FR-033 to FR-040). Reading never saves; bringIn does, through the store.
import { decodeDocument, encodeDocument } from 'archline-axi';
import { MAX_INPUT, architectureOn, checkProject, fnv1a, fromArchline, modelName, normalize } from './record.js';
import { openArchitecture } from './architecture.js';

const fileBase = (name) => String(name).replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
const fail = (reason, extra) => ({ ok: false, reason, ...extra });

// "Project file": everything, hidden aspects and the timeline included, and no id, rev or times.
export function projectFile(record) {
  const { name, text, project } = record;
  return { name: `${fileBase(name)}.productline.json`, text: JSON.stringify({ productline: 1, name, text, project }) };
}

// "Files for the command line": shop.dsl, and shop.arch beside it while Architecture is on, for eventline-axi's sidecars.
export function cliFiles(record) {
  const base = fileBase(record.name);
  const files = [{ name: `${base}.dsl`, text: record.text }];
  if (architectureOn(record)) files.push({ name: `${base}.arch`, text: record.project.architecture.text });
  return files;
}

// archline's facts from a document archline opens; its refusal is the reason.
function openArchline(text, parse) {
  const d = decodeDocument(text, { parse });
  return d.ok ? { ok: true, record: fromArchline(JSON.parse(encodeDocument(d.value))) } : fail('archline-refused', { message: d.error.message });
}

function readJson(text, parse) {
  let data;
  try { data = JSON.parse(text); } catch { return fail('unreadable'); }
  if (data?.productline === undefined) return openArchline(text, parse);
  const valid = data.productline === 1 && typeof data.name === 'string' && typeof data.text === 'string' && (data.project === undefined || checkProject(data.project).ok);
  if (!valid) return fail('unreadable');
  const record = { name: data.name, text: data.text };
  if (data.project) record.project = data.project;
  return { ok: true, record };
}

// .dsl files, each with the .arch file of the same name; the name is the file's, as eventline's import does.
function pairFiles(files) {
  const byName = (ext) => new Map(files.filter((f) => f.name.toLowerCase().endsWith(ext)).map((f) => [f.name.slice(0, -ext.length), f.text]));
  const dsl = byName('.dsl');
  const arch = byName('.arch');
  if (dsl.size + arch.size !== files.length) return fail('unreadable');
  if (!dsl.size) return fail('arch-alone');
  if ([...arch.keys()].some((k) => !dsl.has(k))) return fail('unpaired');
  const records = [...dsl].map(([name, text]) => {
    const r = { name, text: normalize(text) };
    if (arch.has(name)) r.project = { v: 1, architecture: { on: true, rev: 1, text: normalize(arch.get(name)) } };
    return r;
  });
  return { ok: true, records };
}

// Files opened together: one JSON file (a project file or archline's export), or .dsl files with their .arch files.
export function readFiles(files, { parse }) {
  if (files.some((f) => f.text.length > MAX_INPUT)) return fail('too-large');
  if (files.length === 1 && files[0].name.toLowerCase().endsWith('.json')) {
    const r = readJson(files[0].text, parse);
    return r.ok ? { ok: true, records: [r.record] } : r;
  }
  return pairFiles(files);
}

// The facts in archline.document, or null when it is missing or not JSON.
function facts(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

// FR-038: archline's document is offered unless it is missing, untouched (no model and no timeline) or the one last brought in.
export function archlineOffer(store) {
  const raw = store.archlineDocument();
  if (raw == null) return null;
  const doc = facts(raw);
  const untouched = doc && doc.source == null && !(Array.isArray(doc.history) && doc.history.length);
  const fingerprint = fnv1a(raw);
  if (untouched || store.meta().archline === fingerprint) return null;
  return { name: typeof doc?.source?.text === 'string' ? modelName(doc.source.text) : 'Untitled', fingerprint };
}

// FR-039, FR-040: archline.document becomes Architecture on the matching project, or a new project; the original is untouched.
export function bringIn(store, { parse }) {
  const raw = store.archlineDocument();
  const opened = raw == null ? fail('archline-refused', { message: 'there is no archline document' }) : openArchline(raw, parse);
  if (!opened.ok) return { ...opened, text: raw };
  const match = store.matchForArchline(opened.record.text);
  const result = match
    ? store.write(match, { ...match, project: { ...match.project, v: 1, architecture: opened.record.project.architecture } })
    : store.create(opened.record);
  if (!result.ok) return result;
  store.setMeta({ archline: fnv1a(raw) });
  return { ok: true, record: result.record, added: Boolean(match), architecture: openArchitecture(result.record, { parse }) };
}
