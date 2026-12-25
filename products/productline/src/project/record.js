// The project record (spec 069, "Lane C1: the store contract"): eventline's model record plus an optional `project` field.
import { decodeDocument, DEFAULT_ARCH, DOC_VERSION } from 'archline-axi';

export const MODEL = 'eventline.app.v1.model.';
export const INDEX = 'eventline.app.v1.index';
export const META = 'productline.v1.meta';
export const ARCHLINE_DOCUMENT = 'archline.document';
export const TIMELINE_LIMIT = 100;
export const MAX_INPUT = 1024 * 1024;

const isObject = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);

// Structural equality for JSON values, whatever the key order.
export function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]));
}

// eventline's rule (site/app/store.js): the name of the text's system line, else "Untitled".
export function modelName(text) {
  const m = /^\s*system\s+([A-Za-z_][\w-]*)/m.exec(String(text));
  return m ? m[1] : 'Untitled';
}

// Line endings as eventline turns them when it opens a file.
export const normalize = (text) => String(text).replace(/\r\n?/g, '\n');
export const sameText = (a, b) => normalize(a) === normalize(b);

// 32-bit FNV-1a as 8 hex digits: a "changed since" check, not a security hash.
export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Text with no statements (empty, whitespace or comments only) is an empty model, archline's baseline.
export function isEmptyModel(text, parse) {
  let m;
  try { m = parse(String(text)); } catch { return false; }
  return !m.system && Object.values(m).every((v) => !Array.isArray(v) || v.length === 0);
}

// archline does not export its entry check, so a timeline is valid when archline opens a baseline document holding it.
export function validTimeline(timeline) {
  if (!Array.isArray(timeline) || timeline.length > TIMELINE_LIMIT) return false;
  return decodeDocument(JSON.stringify({ version: DOC_VERSION, arch: DEFAULT_ARCH, source: null, positions: {}, history: timeline })).ok;
}

const isPoint = (p) => isObject(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
export const validPositions = (positions) => isObject(positions) && Object.values(positions).every(isPoint);

function validArchitecture(a) {
  if (!isObject(a) || typeof a.on !== 'boolean' || typeof a.text !== 'string') return false;
  if (!Number.isInteger(a.rev) || a.rev < 1) return false;
  return (a.positions === undefined || validPositions(a.positions)) && (a.timeline === undefined || validTimeline(a.timeline));
}

// A stored `project`: ok, `newer` (v above 1) or `damaged`. A `drawn` left while the text draws is not damage.
export function checkProject(project) {
  if (!isObject(project) || !Number.isInteger(project.v)) return { ok: false, reason: 'damaged' };
  if (project.v > 1) return { ok: false, reason: 'newer' };
  if (project.v !== 1) return { ok: false, reason: 'damaged' };
  if (project.drawn !== undefined && typeof project.drawn !== 'string') return { ok: false, reason: 'damaged' };
  if (project.architecture !== undefined && !validArchitecture(project.architecture)) return { ok: false, reason: 'damaged' };
  return { ok: true };
}

export const freshArchitecture = () => ({ on: true, rev: 1, text: DEFAULT_ARCH });

// Turning an aspect on the first time creates its part with the engine's default text; hiding changes only `on` (FR-010).
export function turnOn(record) {
  const project = { v: 1, ...record.project };
  project.architecture = project.architecture ? { ...project.architecture, on: true } : freshArchitecture();
  return { ...record, project };
}

export function hide(record) {
  if (!record.project?.architecture) return record;
  return { ...record, project: { ...record.project, architecture: { ...record.project.architecture, on: false } } };
}

export const architectureOn = (record) => record.project?.architecture?.on === true;

// archline's saved facts as a project (FR-039): the model's name follows its text, and `version` is dropped.
export function fromArchline({ arch, source, positions, history }) {
  const text = source ? normalize(source.text) : '';
  return { name: modelName(text), text, project: { v: 1, architecture: { on: true, rev: 1, text: arch, positions: positions ?? {}, timeline: history ?? [] } } };
}
