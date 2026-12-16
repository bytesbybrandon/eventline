import * as core from '../../src/model.js';
import { importEventlineDsl } from '../../src/import-eventline.js';
import { parse } from './scenarios.js';
const NAMES = { users: 'architecture-users-grown', latency: 'architecture-latency-increased', 'latency-light': 'architecture-latency-increased', faulttolerance: 'architecture-fault-tolerance-required', 'availability-4': 'architecture-availability-target-set', 'availability-5': 'architecture-availability-target-set', burst: 'architecture-traffic-burst-detected' };
let n = 0;
export const api = {
  baseline: () => core.createBaseline(),
  setMode: core.setMode,
  apply: (s, key, params) => core.reduce(s, { name: NAMES[key], params, id: `e${++n}`, at: 't' }),
  importDsl: (text, name, mode) => importEventlineDsl(text, { name, parse, mode }),
};
