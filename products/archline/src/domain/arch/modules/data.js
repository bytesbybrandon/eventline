// arch.data: stores for read models, settings of the stores services write to, read model caches and CDN, and tenancy.
import { STORE_KINDS, CACHE_ENGINES, MAX_REPLICAS, DURATION, RELAYS } from '../../data.js';
import { TENANCIES } from '../../tenancy.js';
import { defaultRuntime } from '../../compute.js';
import { elementKey } from '../../keys.js';
import { isName } from '../lexer.js';
import { GROUP_LABEL_MAX, slug, serviceKey } from '../groupings.js';
import { runFor, repeated } from './deploy.js';

export const readModelKey = (name) => elementKey('read-model', name);
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
// Request-response split designs have no bus, so what nothing records reaches nothing (spec 009 B12).
const noBus = (required) => { const { mode = 'eda', topology = 'monolith' } = required.style.style ?? {}; return mode !== 'eda' && topology !== 'monolith'; };

// What a primary line sets up: the store of a group or unit before that of a service; '' is a monolith's one store.
export const primaryTarget = (groupings, name) => {
  if (name === null) return '';
  const gr = groupings.find((g) => same(g.label, name));
  return gr ? `og:${gr.id}` : serviceKey(name);
};

// kind, shard and replicas, shared by store and primary, and the keys in `extra`. Null when something was reported.
function settings(st, ctx, extra = []) {
  const bad = (message) => { ctx.fail(message); return null; };
  const allowed = [...extra, 'kind', 'shard', 'replicas'];
  const other = [...st.block.keys()].find((k) => !allowed.includes(k));
  if (other) return bad(`${st.keyword} takes ${allowed.join(', ')}; "${other}" is not a key`);
  for (const k of ['kind', 'shard', 'replicas', 'relay']) if (st.block.has(k) && st.block.get(k).length !== 1) return bad(`${k} takes one value`);
  const kind = st.block.get('kind')?.[0] ?? null;
  const shard = st.block.get('shard')?.[0] ?? null;
  const count = st.block.get('replicas')?.[0] ?? '0';
  const relay = st.block.get('relay')?.[0] ?? null;
  if (kind && !STORE_KINDS.includes(kind)) return bad(`"${kind}" is not a store kind. Use: ${STORE_KINDS.join(', ')}`);
  if (!/^\d+$/.test(count) || Number(count) > MAX_REPLICAS) return bad(`replicas takes a whole number from 0 to ${MAX_REPLICAS}`);
  if (relay && !RELAYS.includes(relay)) return bad(`"${relay}" is not an outbox relay. Use: ${RELAYS.join(', ')}`);
  return { kind, shard, replicas: Number(count), relay, line: st.line, endLine: st.endLine };
}


const groupsOf = (required) => [...required.style.groups, ...required.deploy.units];

export default {
  name: 'data',
  requires: ['style', 'deploy'],
  init: () => ({ stores: [], primaries: [], caches: [], cdns: [], tenancy: null }),
  statements: {
    store(st, ctx) {
      if (st.args.length !== 1 || !isName(st.args[0]) || !st.block) return ctx.fail('store needs a name and a block, such as store Timelines { readmodels: UserTimeline; kind: key-value }');
      const label = st.args[0].v.trim();
      if (!slug(label) || label.length > GROUP_LABEL_MAX) return ctx.fail(`A store name has 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`);
      const s = settings(st, ctx, ['readmodels']);
      if (!s) return undefined;
      const names = st.block.get('readmodels') || [];
      const readModels = names.filter((n, i) => names.findIndex((m) => same(m, n)) === i);
      if (!readModels.length) return ctx.fail(`store ${label} needs at least one read model: { readmodels: A, B }`);
      return ctx.own.stores.push({ ...s, id: slug(label), label, readModels });
    },
    primary(st, ctx) {
      if (st.args.length > 1 || (st.args.length && !isName(st.args[0])) || !st.block) return ctx.fail('primary needs a block, such as primary TweetFeed { kind: document; replicas: 2 }. Leave the name out for the store of a monolith');
      const s = settings(st, ctx, ['relay']);
      return s && ctx.own.primaries.push({ ...s, target: st.args[0]?.v ?? null });
    },
    cache(st, ctx) {
      const [target, ...rest] = st.args;
      const usage = 'cache needs a read model, such as cache UserTimeline redis ttl 5m, or cache UserTimeline none';
      if (!isName(target) || st.block || rest.some((t) => t.t !== 'word')) return ctx.fail(usage);
      const words = rest.map((t) => t.v);
      let engine = 'cache';
      if (words.length && words[0] !== 'ttl') {
        engine = words.shift();
        if (engine !== 'none' && !CACHE_ENGINES.includes(engine)) return ctx.fail(`"${engine}" is not a cache. Use: ${CACHE_ENGINES.join(', ')}, none`);
      }
      if (words.length && (engine === 'none' || words.length !== 2 || words[0] !== 'ttl')) return ctx.fail(usage);
      const ttl = words[1] ?? null;
      if (ttl && !DURATION.test(ttl)) return ctx.fail(`"${ttl}" is not a duration. Write it like 60s, 5m, 24h or 7d`);
      return ctx.own.caches.push({ target: target.v, engine, ttl, line: st.line, endLine: st.endLine });
    },
    cdn(st, ctx) {
      const [target, ...rest] = st.args;
      const usage = 'cdn needs a read model, such as cdn SeatMap ttl 60s, or cdn SeatMap ttl 60s hit 95%';
      if (!isName(target) || st.block || rest.length % 2) return ctx.fail(usage);
      const set = { ttl: null, hit: null };
      for (let i = 0; i < rest.length; i += 2) {
        const [key, value] = [rest[i].v, rest[i + 1].v];
        if (!Object.hasOwn(set, key) || set[key] !== null) return ctx.fail(usage);
        if (key === 'ttl' && !DURATION.test(value)) return ctx.fail(`"${value}" is not a duration. Write it like 60s, 5m, 24h or 7d`);
        const percent = /^(\d{1,2})%$/.exec(value);
        if (key === 'hit' && !Number(percent?.[1])) return ctx.fail('hit takes the share of requests the CDN answers, from 1% to 99%');
        set[key] = key === 'hit' ? Number(percent[1]) / 100 : value;
      }
      return ctx.own.cdns.push({ target: target.v, ...set, line: st.line, endLine: st.endLine });
    },
    tenancy(st, ctx) {
      const prev = ctx.own.tenancy;
      if (prev) return ctx.fail(`tenancy is already set on line ${prev.line}`);
      const [model, by, field, ...rest] = st.args;
      if (!TENANCIES.includes(model?.v) || by?.v !== 'by' || field?.t !== 'word' || rest.length) return ctx.fail(`tenancy needs a model (${TENANCIES.join(', ')}) and the field that names the tenant, such as tenancy shared by tenantId`);
      const other = [...(st.block?.keys() ?? [])].find((k) => k !== 'dedicated');
      if (other) return ctx.fail(`tenancy takes dedicated only; "${other}" is not a key`);
      if (st.block && model.v !== 'hybrid') return ctx.fail('dedicated names the tenants with stores of their own, which only tenancy hybrid has');
      ctx.own.tenancy = { model: model.v, field: field.v, dedicated: st.block?.get('dedicated') ?? [], line: st.line, endLine: st.endLine };
      return undefined;
    },
  },
  checks: [
    ({ own, required }) => [
      ...repeated(own.stores, (s) => s.id, (s, p) => `The store name ${s.label} is already used on line ${p.line}`),
      ...repeated(own.stores.flatMap((s) => s.readModels.map((name) => ({ name, label: s.label, line: s.line, endLine: s.endLine }))), (r) => r.name.toLowerCase(), (r, p) => `${r.name} is already in store ${p.label} (line ${p.line}); a read model lives in one store`),
      ...repeated(own.primaries, (p) => primaryTarget(groupsOf(required), p.target), (p, q) => `${p.target ?? 'This store'} already has a primary line on line ${q.line}`),
      ...repeated(own.caches, (c) => c.target.toLowerCase(), (c, p) => `${c.target} already has a cache line on line ${p.line}`),
      ...repeated(own.cdns, (c) => c.target.toLowerCase(), (c, p) => `${c.target} already has a cdn line on line ${p.line}`),
    ],
  ],
  rules: [
    {
      id: 'unknown-reference',
      check: ({ own, required, services, readModels }) => {
        const out = [];
        if (readModels) {
          const known = (name) => readModels.some((r) => same(r.label, name));
          const hint = readModels.length ? `The imported model's read models: ${readModels.map((r) => r.label).join(', ')}` : 'The imported model has no read models';
          for (const s of own.stores) for (const n of s.readModels) if (!known(n)) out.push({ at: s, message: `${n} is not a read model of the imported model. ${hint}` });
          for (const c of [...own.caches, ...own.cdns]) if (!known(c.target)) out.push({ at: c, message: `${c.target} is not a read model of the imported model. ${hint}` });
        }
        if (services) {
          for (const p of own.primaries) {
            if (p.target === null || same(p.target, 'core') || groupsOf(required).some((g) => same(g.label, p.target))) continue;
            const inside = groupsOf(required).find((g) => g.services.some((s) => same(s, p.target)));
            if (inside) out.push({ at: p, message: `${p.target} uses the store of ${inside.label}; write primary ${inside.label} instead` });
            else if (!services.some((s) => same(s.label, p.target))) out.push({ at: p, message: `${p.target} is not a service, group or unit` });
          }
        }
        return out;
      },
    },
    {
      id: 'shard-field-missing',
      check: ({ own, readModels }) => own.stores.filter((s) => s.shard && s.shard !== 'none').flatMap((s) => (readModels || [])
        .filter((r) => r.params.length && s.readModels.some((n) => same(n, r.label)) && !r.params.includes(s.shard))
        .map((r) => ({ at: s, message: `${s.label} is sharded by ${s.shard}, but ${r.label} is looked up by ${r.params.join(', ')}, so each of its reads goes to every shard` }))),
    },
    {
      id: 'tenant-shard',
      check: ({ own, required, services, shards }) => {
        const t = own.tenancy;
        if (!t || t.model === 'per-tenant') return [];
        const groups = groupsOf(required);
        const monolith = (required.style.style?.topology ?? 'monolith') === 'monolith';
        const primaries = own.primaries.filter((p) => (p.target === null) === monolith);
        const elsewhere = (shard) => shard && shard !== 'none' && shard !== t.field;
        const written = [...primaries, ...own.stores].filter((s) => elsewhere(s.shard))
          .map((s) => ({ at: s, message: `${s.label ?? s.target ?? 'The store'} is sharded by ${s.shard}, so the data of one tenant is spread over every shard. Shard it by ${t.field}` }));
        // Stores without a line of their own are sharded the way the model says.
        const chosen = new Set(primaries.filter((p) => p.shard).map((p) => primaryTarget(groups, p.target)));
        const annotated = monolith ? [{ name: 'the store', key: '', shards }] : (services || []).map((s) => {
          const gr = groups.find((g) => g.services.some((n) => same(n, s.label)));
          return { name: gr?.label ?? s.label, key: gr ? `og:${gr.id}` : s.key, shards: s.shards };
        });
        const names = [...new Set(annotated.filter((a) => !chosen.has(a.key) && a.shards?.some(elsewhere)).map((a) => `${a.name} by ${a.shards.join(' and ')}`))];
        return [...written, ...(names.length ? [{ at: t, message: `The model shards ${names.join(', ')}, so the data of one tenant is spread over every shard. Set shard: ${t.field} on ${monolith ? 'the primary line' : 'their primary lines'}` }] : [])];
      },
    },
    {
      id: 'tenant-lookup',
      check: ({ own, readModels }) => {
        const t = own.tenancy;
        const names = t ? (readModels || []).filter((r) => !r.params.includes(t.field)).map((r) => r.label) : [];
        return names.length ? [{ at: t, message: `${names.join(', ')} can be read without a ${t.field}, so nothing keeps one tenant from getting another's data. Add ${t.field} to ${names.length > 1 ? 'their parameters' : 'its parameters'} in the model` }] : [];
      },
    },
    {
      id: 'event-unrecorded',
      check: ({ required, unfed }) => (noBus(required) ? (unfed || []).filter((u) => u.event).map(({ event, readModel, worker }) => ({ message: 'Nothing in the model records ' + event + (readModel ? ', so it feeds ' + readModel + ' from no store' : ', so it triggers ' + worker + ' from no service') + ': request-response services have no bus to hear it from' })) : []),
    },
    {
      id: 'read-model-unfed',
      check: ({ required, unfed }) => (noBus(required) ? (unfed || []).filter((u) => !u.event).map(({ readModel }) => ({ message: readModel + ' lists no events, so it projects from no store: request-response services have no bus to hear them from' })) : []),
    },
    {
      id: 'relay-unused',
      check: ({ own, required }) => {
        const { mode = 'eda', persistence = 'event-sourced' } = required.style.style ?? {};
        if (mode === 'eda' && persistence === 'state') return [];
        return own.primaries.filter((p) => p.relay).map((p) => ({ at: p, message: `${p.target ?? 'The store'} has no outbox relay: only event-driven designs over a state store publish through an outbox` }));
      },
    },
    {
      id: 'function-connections',
      check: ({ own, required }) => {
        const topology = required.style.style?.topology;
        const { units, runs } = required.deploy;
        const onFunctions = (name) => (runFor(units, runs, name)?.on ?? defaultRuntime(topology)) === 'functions';
        const membersOf = (name) => required.style.groups.find((g) => same(g.label, name))?.services ?? [name];
        return own.primaries
          .filter((p) => p.kind === 'relational' && (p.target === null) === (!topology || topology === 'monolith') && membersOf(p.target ?? 'api').some(onFunctions))
          .map((p) => ({ at: p, message: `${p.target ?? 'The API'} runs on functions, and each running function opens its own connection to a relational store. Plan for a connection pooler` }));
      },
    },
  ],
  resolve(own, fields, { scoped }) {
    // A read model's key comes from the model, since a name alone can't say its context (spec 009 B8).
    const keyOf = (name) => (scoped || []).find((x) => x.kind === 'read-model' && same(x.shown, name))?.key ?? readModelKey(name);
    fields.stores = own.stores.map(({ id, label, readModels, kind, shard, replicas }) => ({ id, label, readModels: readModels.map(keyOf), kind, shard, replicas }));
    for (const { target, kind, shard, replicas, relay } of own.primaries) fields.primaries[primaryTarget(fields.groupings, target)] = { kind, shard, replicas, relay };
    for (const { target, engine, ttl } of own.caches) fields.caches[keyOf(target)] = { engine, ttl };
    for (const { target, ttl, hit } of own.cdns) fields.cdn[keyOf(target)] = { ttl, hit };
    fields.tenancy = own.tenancy && { model: own.tenancy.model, field: own.tenancy.field, dedicated: [...own.tenancy.dedicated] };
  },
};
