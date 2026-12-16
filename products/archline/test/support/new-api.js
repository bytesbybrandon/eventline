import { createArchline } from '../../src/features/archline.js';
import { project } from '../../src/domain/projection.js';
import { importEventlineDsl } from '../../src/adapters/eventline.js';
import { parse } from './scenarios.js';

const NAMES = { users: 'architecture-users-grown', latency: 'architecture-latency-increased', 'latency-light': 'architecture-latency-increased', faulttolerance: 'architecture-faulttolerance-required', 'availability-4': 'architecture-availabilitytarget-set', 'availability-5': 'architecture-availabilitytarget-set', burst: 'architecture-trafficburst-detected' };
let n = 0;
export const app = createArchline({ clock: { now: () => 't' }, ids: { next: () => `e${++n}` } });
const must = (r) => { if (!r.ok) throw new Error(r.error.message); return r.value; };

// Scenario API over documents; scenarios compare projections.
export const api = {
  baseline: () => app.initialState(),
  setMode: (doc, mode) => must(app.changeStyle(doc, mode)),
  apply: (doc, key, params) => must(app.recordRequirement(doc, { name: NAMES[key], params })),
  importDsl: (text, name, mode) => must(app.importDraft(must(app.changeStyle(app.initialState(), mode)), must(importEventlineDsl(text, { parse, name })))),
};
export const view = (doc) => project(doc);
