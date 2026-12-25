// arch.data: stores for read models, settings of the stores services write to, read model caches and CDN, and tenancy.
import { STORE_KINDS, CACHE_ENGINES, MAX_REPLICAS, DURATION, RELAYS } from '../../data.js';
import { TENANCIES } from '../../tenancy.js';
import { defaultRuntime } from '../../compute.js';
import { elementKey } from '../../keys.js';
import { isName } from '../lexer.js';
import { GROUP_LABEL_MAX, slug, serviceKey } from '../groupings.js';
import { runFor, repeated } from './deploy.js';

/**
 * The key of a read model with this name.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export const readModelKey = (name) => elementKey('read-model', name);
/**
 * Whether two names match, ignoring case.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
/**
 * Request-response split designs have no bus, so what nothing records reaches nothing (spec 009 B12).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
const noBus = (required) => { const { mode = 'eda', topology = 'monolith' } = required.style.style ?? {}; return mode !== 'eda' && topology !== 'monolith'; };

/**
 * What a primary line sets up: the store of a group or unit before that of a service, keyed by its @id when the draft's
 * ids give one; '' is a monolith's one store.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(G + i) where G = groups and units, a find over them, i = ids
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const primaryTarget = (groupings, name, ids) => {
  if (name === null) return '';
  const gr = groupings.find((g) => same(g.label, name));
  return gr ? `og:${gr.id}` : serviceKey(name, ids);
};

/**
 * kind, shard and replicas, shared by store and primary, and the keys in `extra`. Null when something was reported.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(k) where k = keys in the block
 * - Cyclomatic Complexity (CC): 20 measured; target <= 8, over target
 * - Branch Coverage: 72.2% measured; target >= 90%, below target
 * - CRAP Score: 28.6 measured; threshold <= 10, over threshold
 * - Caching: none
 */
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


/**
 * The store groups and deployment units together, the groupings a name can refer to.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(G) where G = groups and units
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const groupsOf = (required) => [...required.style.groups, ...required.deploy.units];

export default {
  name: 'data',
  requires: ['style', 'deploy'],
  /**
   * The empty state of the data module.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(1)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  init: () => ({ stores: [], primaries: [], caches: [], cdns: [], tenancy: null }),
  statements: {
    /**
     * Reads a store line: its name, its settings and the read models it keeps.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(k + m²) where k = keys in the block, m = read models listed, a findIndex per name
     * - Cyclomatic Complexity (CC): 9 measured; target <= 8, over target
     * - Branch Coverage: 92.3% measured; target >= 90%
     * - CRAP Score: 9.0 measured; threshold <= 10
     * - Caching: none
     */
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
    /**
     * Reads a primary line: the settings of a store that services write to.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(k) where k = keys in the block
     * - Cyclomatic Complexity (CC): 8 measured; target <= 8
     * - Branch Coverage: 80% measured; target >= 90%, below target
     * - CRAP Score: 8.5 measured; threshold <= 10
     * - Caching: none
     */
    primary(st, ctx) {
      if (st.args.length > 1 || (st.args.length && !isName(st.args[0])) || !st.block) return ctx.fail('primary needs a block, such as primary TweetFeed { kind: document; replicas: 2 }. Leave the name out for the store of a monolith');
      const s = settings(st, ctx, ['relay']);
      return s && ctx.own.primaries.push({ ...s, target: st.args[0]?.v ?? null });
    },
    /**
     * Reads a cache line: the engine and time to live of a read model's cache.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(w) where w = words on the line
     * - Cyclomatic Complexity (CC): 15 measured; target <= 8, over target
     * - Branch Coverage: 60% measured; target >= 90%, below target
     * - CRAP Score: 29.4 measured; threshold <= 10, over threshold
     * - Caching: none
     */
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
    /**
     * Reads a cdn line: the time to live and hit share of a read model's CDN.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(w) where w = words on the line
     * - Cyclomatic Complexity (CC): 13 measured; target <= 8, over target
     * - Branch Coverage: 60% measured; target >= 90%, below target
     * - CRAP Score: 23.8 measured; threshold <= 10, over threshold
     * - Caching: none
     */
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
    /**
     * Reads the tenancy line: the tenancy model, the field that names the tenant and the dedicated tenants.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(k) where k = keys in the block
     * - Cyclomatic Complexity (CC): 16 measured; target <= 8, over target
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 16.0 measured; threshold <= 10, over threshold
     * - Caching: none
     */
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
    /**
     * The repeated lines: a store name used twice, a read model placed on two stores, and a second primary, cache or cdn line for one target.
     *
     * # Performance & Risk Budget
     * - Tier: P0 (edit loop < 50 ms at 10x)
     * - Complexity: O(s + r + p · G + c) where s = store lines, r = read models placed, p = primary lines, G = groupings, c = cache and cdn lines
     * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 2; target <= 8
     * - Branch Coverage: 100% measured; target >= 90%
     * - CRAP Score: 1.0 measured; threshold <= 10
     * - Caching: none
     */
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
      /**
       * Reports store, cache and cdn names that are not read models, and primary targets that are not a service, group or unit.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(m · R + P · (G + S)) where m = names in stores, caches and cdns, R = read models, P = primaries, G = grouped services, S = services
       * - Cyclomatic Complexity (CC): 15 measured; target <= 8, over target
       * - Branch Coverage: 94.1% measured; target >= 90%
       * - CRAP Score: 15.0 measured; threshold <= 10, over threshold
       * - Caching: none
       */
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
      /**
       * Reports sharded stores whose read models are looked up without the shard field, so each read goes to every shard.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(T · R · m) where T = sharded stores, R = read models, m = read models in a store
       * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 1.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, readModels }) => own.stores.filter((s) => s.shard && s.shard !== 'none').flatMap((s) => (readModels || [])
        .filter((r) => r.params.length && s.readModels.some((n) => same(n, r.label)) && !r.params.includes(s.shard))
        .map((r) => ({ at: s, message: `${s.label} is sharded by ${s.shard}, but ${r.label} is looked up by ${r.params.join(', ')}, so each of its reads goes to every shard` }))),
    },
    {
      id: 'tenant-shard',
      /**
       * Reports stores sharded by a field other than the tenant field, from the text and from the model.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(St + P · G + S · g) where St = stores, P = primaries, G = groups and units, S = services, g = grouped services
       * - Cyclomatic Complexity (CC): 9 measured, its callbacks at most 4; target <= 8, over target
       * - Branch Coverage: 81.8% measured; target >= 90%, below target
       * - CRAP Score: 9.5 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required, services, shards, ids }) => {
        const t = own.tenancy;
        if (!t || t.model === 'per-tenant') return [];
        const groups = groupsOf(required);
        const monolith = (required.style.style?.topology ?? 'monolith') === 'monolith';
        const primaries = own.primaries.filter((p) => (p.target === null) === monolith);
        const elsewhere = (shard) => shard && shard !== 'none' && shard !== t.field;
        const written = [...primaries, ...own.stores].filter((s) => elsewhere(s.shard))
          .map((s) => ({ at: s, message: `${s.label ?? s.target ?? 'The store'} is sharded by ${s.shard}, so the data of one tenant is spread over every shard. Shard it by ${t.field}` }));
        // Stores without a line of their own are sharded the way the model says.
        const chosen = new Set(primaries.filter((p) => p.shard).map((p) => primaryTarget(groups, p.target, ids)));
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
      /**
       * Reports read models whose parameters lack the tenant field, under a tenancy line.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(R · p) where R = read models, p = parameters of each
       * - Cyclomatic Complexity (CC): 5 measured; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 5.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, readModels }) => {
        const t = own.tenancy;
        const names = t ? (readModels || []).filter((r) => !r.params.includes(t.field)).map((r) => r.label) : [];
        return names.length ? [{ at: t, message: `${names.join(', ')} can be read without a ${t.field}, so nothing keeps one tenant from getting another's data. Add ${t.field} to ${names.length > 1 ? 'their parameters' : 'its parameters'} in the model` }] : [];
      },
    },
    {
      id: 'event-unrecorded',
      /**
       * Reports events nothing records in a request-response split design, which has no bus.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(u) where u = unfed entries
       * - Cyclomatic Complexity (CC): 3 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 3.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ required, unfed }) => (noBus(required) ? (unfed || []).filter((u) => u.event).map(({ event, readModel, worker }) => ({ message: 'Nothing in the model records ' + event + (readModel ? ', so it feeds ' + readModel + ' from no store' : ', so it triggers ' + worker + ' from no service') + ': request-response services have no bus to hear it from' })) : []),
    },
    {
      id: 'read-model-unfed',
      /**
       * Reports read models that list no events in a request-response split design, which has no bus.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(u) where u = unfed entries
       * - Cyclomatic Complexity (CC): 3 measured; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 3.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ required, unfed }) => (noBus(required) ? (unfed || []).filter((u) => !u.event).map(({ readModel }) => ({ message: readModel + ' lists no events, so it projects from no store: request-response services have no bus to hear them from' })) : []),
    },
    {
      id: 'relay-unused',
      /**
       * Reports relays set on primaries when the design does not publish through an outbox.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(P) where P = primaries
       * - Cyclomatic Complexity (CC): 6 measured, its callbacks at most 2; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 6.0 measured; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required }) => {
        const { mode = 'eda', persistence = 'event-sourced' } = required.style.style ?? {};
        if (mode === 'eda' && persistence === 'state') return [];
        return own.primaries.filter((p) => p.relay).map((p) => ({ at: p, message: `${p.target ?? 'The store'} has no outbox relay: only event-driven designs over a state store publish through an outbox` }));
      },
    },
    {
      id: 'relay-unwritten',
      /**
       * Reports relays set on primaries whose store nothing writes, so it has no relay (spec 009 B16, #275); a group's
       * store is written when one of its members is, and a unit's line applies to each member's store.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(P · (G + m · u)) where P = primaries, G = groups and units, m = members, u = unwritten stores
       * - Cyclomatic Complexity (CC): 8 counted by hand, its callbacks at most 4; target <= 8
       * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage); target >= 90%
       * - CRAP Score: 8.0 computed from those; threshold <= 10
       * - Caching: none
       */
      check: ({ own, required, unwritten }) => {
        const { mode = 'eda', persistence = 'event-sourced', topology = 'monolith' } = required.style.style ?? {};
        if (mode !== 'eda' || persistence !== 'state' || topology === 'monolith') return [];
        const idle = (name) => (unwritten || []).some((n) => same(n, name));
        const members = (name) => groupsOf(required).find((g) => same(g.label, name))?.services ?? [name];
        return own.primaries
          .filter((p) => p.relay && p.target !== null && members(p.target).every(idle))
          .map((p) => ({ at: p, message: `${p.target} has no outbox relay: no command or policy writes its store` }));
      },
    },
    {
      id: 'function-connections',
      /**
       * Reports relational stores written by code on functions, where each running function opens its own connection.
       *
       * # Performance & Risk Budget
       * - Tier: P0 (edit loop < 50 ms at 10x)
       * - Complexity: O(P · (G + M · (Q · U + g))) where P = primaries, G = groups, M = members, Q = run lines, U = units, g = unit services
       * - Cyclomatic Complexity (CC): 2 measured, its callbacks at most 5; target <= 8
       * - Branch Coverage: 100% measured; target >= 90%
       * - CRAP Score: 2.0 measured; threshold <= 10
       * - Caching: none
       */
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
  /**
   * Writes the stores, primaries, caches, CDN and tenancy into the resolved fields.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O((m + K) · X + P · G) where m = read models in stores, K = caches and cdns, X = scoped keys, P = primaries, G = groupings
   * - Cyclomatic Complexity (CC): 5 measured, its callbacks at most 4; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  resolve(own, fields, { scoped, ids }) {
    // A read model's key comes from the model, since a name alone can't say its context (spec 009 B8).
    const keyOf = (name) => (scoped || []).find((x) => x.kind === 'read-model' && same(x.shown, name))?.key ?? readModelKey(name);
    fields.stores = own.stores.map(({ id, label, readModels, kind, shard, replicas }) => ({ id, label, readModels: readModels.map(keyOf), kind, shard, replicas }));
    for (const { target, kind, shard, replicas, relay } of own.primaries) fields.primaries[primaryTarget(fields.groupings, target, ids)] = { kind, shard, replicas, relay };
    for (const { target, engine, ttl } of own.caches) fields.caches[keyOf(target)] = { engine, ttl };
    for (const { target, ttl, hit } of own.cdns) fields.cdn[keyOf(target)] = { ttl, hit };
    fields.tenancy = own.tenancy && { model: own.tenancy.model, field: own.tenancy.field, dedicated: [...own.tenancy.dedicated] };
  },
};
