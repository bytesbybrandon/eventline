import { createArchline, movePosition } from '../../src/features/archline.js';
import { project } from '../../src/domain/projection.js';
import { importEventlineDsl } from '../../src/adapters/eventline.js';
import { parse } from './scenarios.js';

const NAMES = { users: 'architecture-users-grown', latency: 'architecture-latency-increased', 'latency-light': 'architecture-latency-increased', faulttolerance: 'architecture-faulttolerance-required', 'availability-4': 'architecture-availabilitytarget-set', 'availability-5': 'architecture-availabilitytarget-set', burst: 'architecture-trafficburst-detected' };
let n = 0;
export const app = createArchline({ clock: { now: () => 't' }, ids: { next: () => `e${++n}` } });
export const must = (r) => { if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message}`); return r.value; };
export const draftOf = (text, name) => must(importEventlineDsl(text, { parse, name }));
export const serviceKey = (name) => `el:microservice:${name.toLowerCase()}`;

// Scenario API over documents: every command of the engine.
export const api = {
  baseline: () => app.initialState(),
  setMode: (doc, mode) => must(app.changeStyle(doc, mode)),
  setPersistence: (doc, p) => must(app.changePersistence(doc, p)),
  setTopology: (doc, t) => must(app.changeTopology(doc, t)),
  apply: (doc, key, params) => must(app.recordRequirement(doc, { name: NAMES[key], params })),
  importDsl: (text, name, mode) => must(app.importDraft(must(app.changeStyle(app.initialState(), mode)), draftOf(text, name))),
  importInto: (doc, text, name) => must(app.importDraft(doc, draftOf(text, name))),
  update: (doc, text, name) => must(app.updateModel(doc, draftOf(text, name))),
  group: (doc, label, names, share) => must(app.groupServices(doc, { label, services: names.map(serviceKey), share })),
  ungroup: (doc, id) => must(app.ungroupServices(doc, id)),
  scale: (doc, key, instances) => must(app.scaleService(doc, { service: key, instances })),
  resetScale: (doc, key) => must(app.resetServiceScale(doc, key)),
  editArch: (doc, text) => must(app.editArch(doc, text)),
  move: (doc, id, xy) => movePosition(doc, id, xy),
};
export const view = (doc) => project(doc);
