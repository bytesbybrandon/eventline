// Translation slice: an eventline model becomes a mode-neutral architecture draft. An element with an eventline @id is
// keyed by it, so a rename keeps its node (spec 009 B9, spec 011); else draft keys are namespaced names.
import { ok, fail, unexpectedError } from '../domain/result.js';
import { CACHE_ENGINES, DURATION } from '../domain/data.js';

import { elementKey, draftKey } from '../domain/keys.js';

export { elementKey };
const key = elementKey;

const plainName = (param) => String(param).replace(/\?$/, '');

// archline's own annotations in the eventline model: @arch.cache on a read model and @arch.shard on a boundary. eventline
// keeps @arch.* for archline without reading them. A .arch line about the same cache or store wins over them.
const CACHE_FORM = 'Write @arch.cache, @arch.cache(redis), @arch.cache(ttl=5m) or @arch.cache(redis, ttl=5m); the engines are redis, memcache and bergcache';
const SHARD_FORM = 'Write @arch.shard(field), with one of the boundary\'s parameters';
const ARCH_PLACES = { cache: 'views', shard: 'boundaries' };
const ELEMENT_LISTS = ['commands', 'views', 'policies', 'boundaries', 'declarations', 'actors', 'services', 'contexts', 'workers'];

// The text between the parentheses as positional values and key=value pairs, comments and quotes taken out.
function archArgs(raw) {
  const parts = String(raw ?? '').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ').split(',').map((p) => p.trim()).filter(Boolean);
  const unquote = (v) => v.replace(/^"(.*)"$/, '$1').trim();
  const keys = {};
  const values = [];
  for (const p of parts) {
    const eq = p.indexOf('=');
    if (eq > 0) keys[p.slice(0, eq).trim()] = unquote(p.slice(eq + 1));
    else values.push(unquote(p));
  }
  return { keys, values };
}

// Without an engine it is the generic read cache, the last of CACHE_ENGINES.
const NAMED_ENGINES = CACHE_ENGINES.filter((e) => e !== 'cache');

function archCache(a) {
  const { keys, values } = archArgs(a.raw);
  const ttl = keys.ttl ?? null;
  const valid = values.length <= 1 && (!values.length || NAMED_ENGINES.includes(values[0]))
    && Object.keys(keys).every((k) => k === 'ttl') && (ttl === null || DURATION.test(ttl));
  return valid ? { engine: values[0] ?? 'cache', ttl } : null;
}

function archShard(a, boundary) {
  const { keys, values } = archArgs(a.raw);
  const field = values[0];
  return values.length === 1 && !Object.keys(keys).length && (boundary.params || []).map(plainName).includes(field) ? field : null;
}

// What the @arch annotations say, by element name, or the first one archline can't read.
function readArchAnnotations(model) {
  const caches = new Map();
  const shards = new Map();
  // "(line N)" as eventline writes it, so the import panel can go to the line.
  const problem = (a, message) => fail('arch-annotation-invalid', `${message} (line ${a.line})`, { line: a.line });
  for (const list of ELEMENT_LISTS) {
    for (const el of model[list] || []) {
      for (const a of (el.namespaced || []).filter((x) => x.namespace === 'arch')) {
        const place = ARCH_PLACES[a.name];
        if (!place) return problem(a, `@arch.${a.name} is not an archline annotation. archline reads @arch.cache on a read model and @arch.shard on a boundary`);
        if (place !== list) return problem(a, `@arch.${a.name} goes on a ${place === 'views' ? 'read model' : 'boundary'}`);
        const found = a.name === 'cache' ? caches : shards;
        if (found.has(el)) return problem(a, `@arch.${a.name} is written twice on ${el.name}`);
        const value = a.name === 'cache' ? archCache(a) : archShard(a, el);
        if (!value) return problem(a, a.name === 'cache' ? CACHE_FORM : `${SHARD_FORM} (${(el.params || []).map(plainName).join(', ')})`);
        found.set(el, value);
      }
    }
  }
  return ok({ caches, shards });
}

// Read models and commands of two contexts stay apart (spec 009 B8). The shown name is `Order` while one place defines
// it and `Sales.Order` once a second one does; one outside any context stays `Order`. Events and workers go by name.
function scopes(list) {
  const places = new Map();
  for (const x of list || []) { const k = x.name.toLowerCase(); places.set(k, new Set([...(places.get(k) || []), x.context ?? null])); }
  const shown = (x) => (x.context && places.get(x.name.toLowerCase()).size > 1 ? `${x.context}.${x.name}` : x.name);
  // The element a name means from a context: the one there, else the one outside any context, else the first.
  const find = (name, context) => {
    const named = (list || []).filter((x) => x.name === name);
    return named.find((x) => (x.context ?? null) === (context ?? null)) ?? named.find((x) => !x.context) ?? named[0];
  };
  return { shown, find, named: (name, context) => { const x = find(name, context); return x ? shown(x) : name; } };
}

// An @id written on two elements (kind, context and name, as eventline's duplicate-id counts them) names none of them,
// so the elements keep their name keys and a line by that id names nothing (spec 011 D9).
function sharedIds(model) {
  const names = new Map();
  for (const list of ELEMENT_LISTS) {
    for (const x of model[list] || []) if (x.id) names.set(x.id, new Set([...(names.get(x.id) || []), `${list}:${x.context ?? ''}:${String(x.name).toLowerCase()}`]));
  }
  return new Set([...names].filter(([, n]) => n.size > 1).map(([id]) => id));
}

// The draft being built, with its helpers: one node per key, refs merged, and edges in the order they are drawn.
function draftBuilder(model) {
  const shared = sharedIds(model);
  const usable = (id) => (id && !shared.has(id) ? id : undefined);
  // edges holds what each actor sends and the store writes; the rest are facts the domain draws edges from (edgesOf).
  const draft = { nodes: [], edges: [], groups: [], apiRefs: [], storeRefs: [], policies: [], commandReads: [] };
  const services = new Set((model.services || []).map((s) => String(s.name).toLowerCase()));
  const isService = (name) => services.has(String(name).toLowerCase());
  // A name that works for a policy is that worker wherever it appears, also as a command's issuer (spec 002 F3).
  const workers = new Set((model.policies || []).flatMap((p) => (p.rules || []).map((r) => r.worker)).filter(Boolean).map((w) => String(w).toLowerCase()));
  const isWorker = (name) => workers.has(String(name).toLowerCase());
  // A node takes the @id of its role's declaration, found by name wherever the element appears (spec 011 D3).
  const declared = { actor: model.actors, service: model.services, worker: model.workers };
  const idOf = (role, name) => usable((declared[role] || []).find((x) => x.id && String(x.name).toLowerCase() === String(name).toLowerCase())?.id);
  const node = (role, kind, name, refs = [name], k = draftKey(role, { id: idOf(role, name), name })) => {
    const ex = draft.nodes.find((n) => n.key === k);
    if (ex) ex.refs = [...new Set([...ex.refs, ...refs])];
    else draft.nodes.push({ key: k, role, kind, label: String(name), refs: [...new Set(refs)] });
    return k;
  };
  const actor = (name) => (isWorker(name) ? node('worker', 'worker', name) : node('actor', 'client', name));
  const participant = (name) => (isService(name) ? node('service', 'service', name) : actor(name));
  const edge = (from, to, rel, label = rel) => draft.edges.push({ from, to, rel, label });
  const views = scopes(model.views);
  const viewKey = (v) => draftKey('read-model', { ...v, id: usable(v.id) });
  return { draft, isService, node, actor, participant, edge, usesStore: false, views, viewKey, usable, commands: scopes(model.commands) };
}

// Declared services, actors, boundaries and one edge per participant into the API, labelled with the commands it sends.
function addParticipants(b, model) {
  const { draft, node, actor, participant, edge, views, viewKey, commands } = b;
  for (const s of model.services || []) node('service', 'service', s.name);
  const sends = new Map();
  for (const a of model.actors || []) sends.set(actor(a.name), []);
  for (const bd of model.boundaries || []) {
    if (!draft.groups.some((g) => g.label === bd.name)) draft.groups.push({ key: key('boundary', bd.name), label: bd.name });
    draft.apiRefs.push(bd.name);
  }
  for (const c of model.commands || []) {
    const name = commands.shown(c);
    draft.apiRefs.push(name);
    // The read models it reads with from [...], read by the command's owner (spec 002 Q6), looked up in its context.
    if (c.from?.length) draft.commandReads.push({ command: name, reads: c.from.map((f) => f.name), keys: c.from.map((f) => { const v = views.find(f.name, c.context); return v ? viewKey(v) : key('read-model', f.name); }) });
    if (!c.actor) continue;
    const k = participant(c.actor);
    sends.set(k, [...(sends.get(k) || []), name]);
  }
  // An actor that sends nothing has no arrow (spec 002 Q8), and a command declared twice is listed once (F4).
  for (const [k, cmds] of sends) if (cmds.length) edge(k, '@api', 'command', [...new Set(cmds)].join(', '));
}

// Events, read models and the workers of policies, with the store edges they need.
function addReadsAndPolicies(b, model) {
  const { draft, node, views, viewKey } = b;
  const events = [...(model.events?.values?.() || [])].map((e) => e.name);
  if (events.length) { b.usesStore = true; draft.storeRefs.push(...events); }
  for (const v of model.views || []) {
    node('read-model', 'read-model', views.shown(v), [v.name], viewKey(v));
    b.usesStore = true;
  }
  addPolicies(b, model);
  if (b.usesStore) b.edge('@api', '@store', 'append');
}

// Who runs a policy: each of its workers, or one automation when it has none (spec 002 F5), labelled with the
// policy's name, else `<trigger event> policy` or `<schedule> policy` (such as `every 1 hours policy`).
function runnersOf(b, p, trigger) {
  const { node, isService } = b;
  const rules = p.rules || [];
  const workers = [...new Set(rules.map((r) => r.worker).filter(Boolean))];
  const name = p.name || trigger || 'policy';
  const cause = trigger || p.trigger?.schedule || 'schedule';
  if (!workers.length) return [{ k: node('automation', 'automation', p.name || `${cause} policy`, [cause, ...(p.name ? [p.name] : [])]), rules }];
  return workers.map((w) => ({ k: isService(w) ? node('service', 'service', w, [w, name]) : node('worker', 'worker', w, [w, name]), rules: rules.filter((r) => r.worker === w) }));
}

// The runner of each policy, triggered from the store, the commands it calls and the events it records, which it
// writes to its owner's store (spec 002 F6).
function addPolicies(b, model) {
  const { draft } = b;
  for (const p of model.policies || []) {
    const trigger = p.trigger?.event;
    if (trigger) { b.usesStore = true; draft.storeRefs.push(trigger); }
    for (const { k, rules } of runnersOf(b, p, trigger)) {
      // The commands it sends, so a service that is also the worker can be triggered at the right function.
      // Looked up in the policy's own context first (spec 009 B8).
      const calls = rules.filter((r) => r.command?.name).map((r) => b.commands.named(r.command.name, p.context));
      const emits = [...new Set(rules.flatMap((r) => (r.emits || []).map((em) => em.event)))];
      if (emits.length) b.usesStore = true;
      draft.policies.push({ runner: k, trigger: trigger || null, calls, emits });
    }
  }
}

// The events each branch that is not a rejection records.
const recordedBy = (c) => [...(c.branches || []), ...(c.always ? [c.always] : [])].filter((br) => !br.reject).flatMap((br) => (br.emits || []).map((em) => em.event));

// Microservice candidates: one per eventline context (a bounded context), else one per boundary, else the declared
// service a command is written with (`SwipeService -> swipeRight`). Each owns its commands and the events they
// record. Only split topologies use this. A service the system block lists as external only calls in.
function ownersOf(model, shown) {
  const owned = new Map();
  const externals = new Set((model.system?.externals || []).map((e) => String(e.name).toLowerCase()));
  const declaredService = (name) => {
    const lower = String(name ?? '').toLowerCase();
    return externals.has(lower) ? null : (model.services || []).find((s) => String(s.name).toLowerCase() === lower)?.name ?? null;
  };
  const serviceOf = (c) => c.context || c.boundary?.name || declaredService(c.actor);
  for (const c of model.commands || []) {
    const name = serviceOf(c);
    if (!name) continue;
    const s = owned.get(name) || owned.set(name, { context: c.context ?? null, boundaries: new Set(), commands: new Set(), events: new Set() }).get(name);
    s.commands.add(shown(c));
    if (c.boundary?.name && c.boundary.name !== name) s.boundaries.add(c.boundary.name);
    for (const ev of recordedBy(c)) s.events.add(ev);
  }
  // Events a policy records belong to its context's service, or to the declared service that runs it.
  for (const p of model.policies || []) {
    for (const r of p.rules || []) {
      const s = owned.get(p.context || declaredService(r.worker));
      if (s) for (const em of r.emits || []) s.events.add(em.event);
    }
  }
  return { owned, serviceOf };
}

// A service takes the id of the context, boundary or declared service it stands for (spec 011 D2).
const idIn = (list, name) => (list || []).find((x) => x.name === name && x.id)?.id;
const serviceIdOf = (model, name) => idIn(model.contexts, name) ?? idIn(model.boundaries, name) ?? idIn(model.services, name);

// The services of a split design, with where each store can be sharded: @arch.shard says so, the boundary's parameters
// are the candidates.
function servicesFrom(model, owned, shardOf, usable) {
  // Two contexts can share a boundary name: it is looked up in the service's context first (spec 009 B8).
  const boundaries = scopes(model.boundaries);
  return [...owned].map(([name, s]) => {
    const bounds = [name, ...s.boundaries].map((n) => boundaries.find(n, s.context)).filter(Boolean);
    return {
      key: draftKey('microservice', { id: usable(serviceIdOf(model, name)), name }), label: name, boundaries: [...s.boundaries], commands: [...s.commands], events: [...s.events],
      shards: [...new Set(bounds.map(shardOf).filter(Boolean))],
      params: [...new Set(bounds.flatMap((b) => (b.params || []).map(plainName)))],
    };
  });
}

// Ids written with @id(...), so .arch lines can name an element as #id and keep working when eventline renames it.
function idsFrom(model, services, b) {
  const ids = [
    ...(model.commands || []).filter((c) => c.id).map((c) => ({ id: c.id, kind: 'command', name: b.commands.shown(c) })),
    ...(model.views || []).filter((v) => v.id).map((v) => ({ id: v.id, kind: 'read-model', name: b.views.shown(v) })),
    ...services.map((s) => ({ id: serviceIdOf(model, s.label), kind: 'service', name: s.label })).filter((x) => x.id),
    ...(model.workers || []).filter((w) => w.id).map((w) => ({ id: w.id, kind: 'worker', name: w.name })),
    ...(model.declarations || []).filter((d) => d.id).map((d) => ({ id: d.id, kind: 'event', name: d.name })),
  ];
  return ids.filter((x, i) => b.usable(x.id) && ids.findIndex((y) => y.id === x.id && y.kind === x.kind && y.name === x.name) === i);
}

/**
 * Translates an eventline model into a style-neutral draft of nodes, edges, services, ids and operations.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (import < 300 ms)
 * - Complexity: O(model) for the steps above, plus O(nodes) per node added (the draft is small next to the view)
 * - Cyclomatic Complexity (CC): measured by `npm run measure` (79 before spec 009 split it into the steps above); target <= 12
 * - Branch Coverage: measured by `npm run measure`; target >= 80%
 * - CRAP Score: measured by `npm run measure`; threshold <= 15
 * - Caching: none
 */
export function translateEventlineModel(model) {
  const read = readArchAnnotations(model);
  const { caches, shards } = read.ok ? read.value : { caches: new Map(), shards: new Map() };
  const b = draftBuilder(model);
  const { draft } = b;
  addParticipants(b, model);
  addReadsAndPolicies(b, model);
  const shardOf = (bd) => shards.get(bd) ?? null;
  draft.commandEvents = {};
  const shown = b.commands.shown;
  for (const c of model.commands || []) draft.commandEvents[shown(c)] = [...new Set([...(draft.commandEvents[shown(c)] || []), ...recordedBy(c)])];
  const { owned, serviceOf } = ownersOf(model, shown);
  draft.services = servicesFrom(model, owned, shardOf, b.usable);
  draft.ids = idsFrom(model, draft.services, b);
  draft.shards = [...new Set((model.boundaries || []).map(shardOf).filter(Boolean))];
  draft.readModels = (model.views || []).map((v) => ({ key: b.viewKey(v), label: b.views.shown(v), name: v.name, params: (v.params || []).map(plainName), cache: caches.get(v) ?? null, update: v.update ?? null, context: v.context ?? null,
    // The events it reads, so a microservice split can project it from the stores that record them.
    events: (v.sources || []).map((s) => s.name) }));
  // The operations a load can be written for, with what the model already says about repeats.
  const deduped = new Set((model.commands || []).filter((c) => Object.hasOwn(c.annotations || {}, 'dedupe')).map(shown));
  const firsts = new Map();
  for (const c of model.commands || []) if (!firsts.has(shown(c))) firsts.set(shown(c), c);
  draft.commands = [...firsts].map(([name, c]) => ({ name, bare: c.name, context: c.context ?? null, dedupe: deduped.has(name) }));
  draft.unboundCommands = [...new Set((model.commands || []).filter((c) => !serviceOf(c)).map(shown))];
  draft.apiRefs = [...new Set(draft.apiRefs)];
  draft.storeRefs = [...new Set(draft.storeRefs)];
  return draft;
}

// shortcut: older eventline-axi parsers accept `view` not `readmodel`; removed when archline pins eventline >= 1.16.
const normalizeDsl = (dsl) => String(dsl).replace(/^(\s*)readmodel\b/gm, '$1view');

/**
 * Parses eventline text and translates it to a draft; a ParseError (numeric line) is the user's, any other throw is a bug.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (import < 300 ms)
 * - Complexity: O(parse + translate) in the model size (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 6.0 from those two; threshold <= 15
 * - Caching: none
 */
export function importEventlineDsl(dsl, { parse, name }) {
  let model;
  // eventline's ParseError carries a numeric line; any other throw is a bug in the parser (spec 006).
  try { model = parse(normalizeDsl(dsl)); } catch (e) { return typeof e?.line === 'number' ? fail('eventline-dsl-invalid', e.message, { name }) : unexpectedError(e); }
  try {
    const annotations = readArchAnnotations(model);
    if (!annotations.ok) return annotations;
    // The text is kept as written so the document can show and re-translate it later.
    return ok({ source: { kind: 'eventline', name: name || model.system?.name || 'eventline-model', text: String(dsl) }, draft: translateEventlineModel(model) });
  } catch (e) { return unexpectedError(e); }
}
