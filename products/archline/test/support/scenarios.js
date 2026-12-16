// Shared golden scenarios. Each returns an ArchState built through the public API.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as core from '../../src/model.js';
import { importEventlineDsl } from '../../src/import-eventline.js';

const { parse } = createRequire(import.meta.url)('eventline-axi');
const dsl = (name) => fs.readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');

export const REQUIREMENTS = [
  ['users', { from_rps: 20, to_rps: 800 }],
  ['latency', { p95_ms: 900, read_heavy: true }],
  ['latency-light', { p95_ms: 300, read_heavy: false }],
  ['faulttolerance', { zones: 3 }],
  ['availability-4', { nines: 99.99 }],
  ['availability-5', { nines: 99.999 }],
  ['burst', { multiplier: 10, duration_min: 15 }],
];

export function scenarios(api) {
  const out = {};
  out['baseline'] = api.baseline();
  for (const mode of ['eda', 'request-response']) out[`baseline.${mode}`] = api.setMode(api.baseline(), mode);
  for (const [key, params] of REQUIREMENTS) {
    const s = api.apply(api.baseline(), key, params);
    out[`req.${key}`] = s;
    out[`req.${key}.eda`] = api.setMode(s, 'eda');
    out[`req.${key}.request-response`] = api.setMode(s, 'request-response');
  }
  let all = api.baseline();
  for (const [key, params] of REQUIREMENTS) all = api.apply(all, key, params);
  out['req.all'] = all;
  out['req.all.request-response'] = api.setMode(all, 'request-response');
  out['req.all.roundtrip'] = api.setMode(api.setMode(all, 'request-response'), 'eda');
  for (const f of ['twitter-pure', 'rate-limiter', 'payment-webhook']) {
    for (const mode of ['eda', 'request-response']) {
      const s = api.importDsl(dsl(`${f}.dsl`), f, mode);
      out[`import.${f}.${mode}`] = api.setMode(s, mode);
    }
    out[`import.${f}.then-users`] = api.apply(api.setMode(api.importDsl(dsl(`${f}.dsl`), f, 'eda'), 'eda'), 'users', { from_rps: 20, to_rps: 800 });
  }
  return out;
}

export { parse, dsl, core, importEventlineDsl };
