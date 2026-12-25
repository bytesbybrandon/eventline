// Fakes for the store's injected dependencies, and the parser and eventline's own store files for the contract tests.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

// From the repository root, so eventline-axi is the workspace package with its site/app/ files, not the npm tarball
// the app in app/ pins, which npm installs in this folder's node_modules.
const require = createRequire(new URL('../../../package.json', import.meta.url));
export const { parse } = require('eventline-axi/parser');
// eventline's app files are loaded unchanged, through the package's location; they are not in its exports.
const eventlineDir = path.dirname(require.resolve('eventline-axi/package.json'));
export const eventlineStore = () => require(path.join(eventlineDir, 'site/app/store.js'));
export const eventlineSession = () => require(path.join(eventlineDir, 'site/app/session.js'));

export const billing = fs.readFileSync(new URL('./fixtures/billing.dsl', import.meta.url), 'utf8');

// localStorage over a Map; `full` makes every setItem throw, as a full or blocked storage does.
export function fakeStorage() {
  const m = new Map();
  return {
    full: false,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

// A clock that moves 1 s per call, ids shaped like eventline's UUIDv7, and a scheduler fired by hand.
export function fakeDeps(extra = {}) {
  let t = Date.UTC(2026, 11, 25);
  let n = 0;
  const pending = [];
  return {
    parse,
    now: () => (t += 1000),
    uuid: () => `01900000-0000-7000-8000-${String(++n).padStart(12, '0')}`,
    schedule(fn, ms) { const job = { fn, ms }; pending.push(job); return () => { job.cancelled = true; }; },
    fire() { const jobs = pending.splice(0); for (const j of jobs) if (!j.cancelled) j.fn(); },
    pending: () => pending.filter((j) => !j.cancelled).length,
    ...extra,
  };
}
