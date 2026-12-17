// Shared scenarios (spec 001, Appendix C). Each returns a document built through the public API.
import fs from 'node:fs';
import { createRequire } from 'node:module';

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
const EXAMPLES = ['twitter-pure', 'rate-limiter', 'payment-webhook'];

export function scenarios(api) {
  const out = {};
  const all = (doc) => REQUIREMENTS.reduce((d, [key, params]) => api.apply(d, key, params), doc);
  const micro = (doc) => api.setTopology(doc, 'microservices');

  // The scenarios recorded before this feature, under the same names.
  out['baseline'] = api.baseline();
  for (const mode of ['eda', 'request-response']) out[`baseline.${mode}`] = api.setMode(api.baseline(), mode);
  for (const [key, params] of REQUIREMENTS) {
    const s = api.apply(api.baseline(), key, params);
    out[`req.${key}`] = s;
    out[`req.${key}.eda`] = api.setMode(s, 'eda');
    out[`req.${key}.request-response`] = api.setMode(s, 'request-response');
  }
  out['req.all'] = all(api.baseline());
  out['req.all.request-response'] = api.setMode(out['req.all'], 'request-response');
  out['req.all.roundtrip'] = api.setMode(api.setMode(out['req.all'], 'request-response'), 'eda');
  for (const f of EXAMPLES) {
    for (const mode of ['eda', 'request-response']) out[`import.${f}.${mode}`] = api.importDsl(dsl(`${f}.dsl`), f, mode);
    out[`import.${f}.then-users`] = api.apply(api.importDsl(dsl(`${f}.dsl`), f, 'eda'), 'users', { from_rps: 20, to_rps: 800 });
  }

  // Every combination of the three style axes.
  for (const mode of ['eda', 'request-response']) {
    for (const p of ['event-sourced', 'state']) {
      for (const t of ['monolith', 'microservices']) out[`style.${mode}.${p}.${t}`] = api.setTopology(api.setPersistence(api.setMode(api.baseline(), mode), p), t);
    }
  }

  // Each requirement in microservices, and all of them.
  for (const [key, params] of REQUIREMENTS) out[`req.${key}.micro`] = api.apply(micro(api.baseline()), key, params);
  out['req.all.micro'] = all(micro(api.baseline()));

  // Imports in microservices, and event-driven over a state store (bus and outbox relays) in each topology.
  for (const f of [...EXAMPLES, 'contexts']) out[`import.${f}.micro`] = api.importInto(micro(api.baseline()), dsl(`${f}.dsl`), f);
  for (const t of ['monolith', 'microservices']) out[`import.twitter-pure.eda-state.${t}`] = api.importInto(api.setTopology(api.setPersistence(api.baseline(), 'state'), t), dsl('twitter-pure.dsl'), 'twitter-pure');
  out['import.keywords'] = api.importInto(api.baseline(), dsl('keywords.dsl'), 'keywords');
  out['nocontexts.micro'] = api.importInto(micro(api.baseline()), dsl('service-worker.dsl'), 'service-worker');

  // Several contexts in microservices: groupings, a fixed count, and every requirement on each.
  const ctx = out['import.contexts.micro'];
  const variants = {
    'ctx.store-group': api.group(ctx, 'Commerce', ['Orders', 'Payments'], 'store'),
    'ctx.unit': api.scale(api.group(ctx, 'Fulfilment', ['Payments', 'Shipping'], 'deployment'), 'og:fulfilment', 3),
    'ctx.scaled': api.scale(ctx, 'el:microservice:orders', 4),
  };
  for (const [name, doc] of Object.entries(variants)) {
    out[name] = doc;
    out[`${name}.all`] = all(doc);
    for (const [key, params] of REQUIREMENTS) out[`${name}.${key}`] = api.apply(doc, key, params);
  }
  out['ctx.all'] = all(ctx);
  out['ctx.ungroup-store'] = api.ungroup(variants['ctx.store-group'], 'commerce');
  out['ctx.ungroup-unit'] = api.ungroup(variants['ctx.unit'], 'fulfilment');
  out['ctx.scale-reset'] = api.resetScale(variants['ctx.scaled'], 'el:microservice:orders');

  // Model updates: identical, orphaning a grouped service, leaving a grouping one service, and bringing it back.
  out['update.same'] = api.update(variants['ctx.scaled'], dsl('contexts.dsl'), 'contexts');
  out['update.keeps-work'] = api.update(api.move(api.apply(variants['ctx.scaled'], 'users', { from_rps: 20, to_rps: 800 }), 'el:microservice:orders', { x: 40, y: 60 }), dsl('contexts-shrunk.dsl'), 'contexts');
  out['update.orphan'] = api.update(api.group(ctx, 'Everything', ['Orders', 'Payments', 'Shipping'], 'store'), dsl('contexts-shrunk.dsl'), 'contexts');
  out['update.one-left'] = api.update(api.group(ctx, 'Back', ['Payments', 'Shipping'], 'store'), dsl('contexts-shrunk.dsl'), 'contexts');
  out['update.back'] = api.update(out['update.one-left'], dsl('contexts.dsl'), 'contexts');

  // .arch edits: a text edit, and a command's change appearing in the text.
  out['arch.edit'] = api.editArch(ctx, `${ctx.arch.trimEnd()}\n// placed by hand\nunit Shop { services: Orders, Payments }\nscale Shop fixed 2\n`);
  out['arch.style-by-command'] = api.setPersistence(api.baseline(), 'state');
  return out;
}

export { parse, dsl };
