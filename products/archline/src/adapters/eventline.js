// Translation slice: an eventline model becomes a style-neutral architecture draft of facts. The graph draws every
// arrow from these facts, so the same ownership rules apply to both topologies (spec 002, Conventions).
// No ids from eventline yet, so draft keys are namespaced names: shortcut: renames in eventline break trace identity,
// upgrade with eventline's stable ids (issue #5).
import { ok, fail, unexpectedError } from '../domain/result.js';

import { elementKey } from '../domain/keys.js';

export { elementKey };
const key = elementKey;
const uniq = (xs) => [...new Set(xs.filter((x) => x !== undefined && x !== null && x !== ''))];
const lc = (s) => String(s).toLowerCase();

export function translateEventlineModel(model) {
  const draft = { nodes: [], edges: [], groups: [], policies: [], readModels: [], commandReads: [], apiRefs: [], storeRefs: [] };
  const node = (role, kind, name, refs = [name]) => {
    const k = key(role, name);
    const ex = draft.nodes.find((n) => n.key === k);
    if (ex) ex.refs = uniq([...ex.refs, ...refs]);
    else draft.nodes.push({ key: k, role, kind, label: String(name), refs: uniq(refs) });
    return k;
  };
  const services = new Set((model.services || []).map((s) => lc(s.name)));
  const policyWorkers = new Set((model.policies || []).flatMap((p) => (p.rules || []).map((r) => r.worker)).filter(Boolean).map(lc));
  // One box per name: a declared service, else a policy worker, else an actor.
  const box = (name) => (services.has(lc(name)) ? node('service', 'service', name) : policyWorkers.has(lc(name)) ? node('worker', 'worker', name) : node('actor', 'client', name));

  for (const s of model.services || []) node('service', 'service', s.name);
  for (const w of model.policies || []) for (const r of w.rules || []) if (r.worker) box(r.worker);
  const sends = new Map();
  for (const a of model.actors || []) if (!policyWorkers.has(lc(a.name)) && !services.has(lc(a.name))) sends.set(node('actor', 'client', a.name), []);
  for (const b of model.boundaries || []) {
    if (!draft.groups.some((g) => g.label === b.name)) draft.groups.push({ key: key('boundary', b.name), label: b.name });
    draft.apiRefs.push(b.name);
  }
  const workerCalls = [];
  for (const c of model.commands || []) {
    draft.apiRefs.push(c.name);
    if (c.from?.length) draft.commandReads.push({ command: c.name, reads: uniq(c.from.map((f) => f.name)) });
    if (!c.actor) continue;
    const k = box(c.actor);
    // A policy worker that issues a command itself calls it like its policy would; it is not an outside client.
    if (policyWorkers.has(lc(c.actor)) && !services.has(lc(c.actor))) { workerCalls.push({ worker: k, command: c.name }); continue; }
    sends.set(k, [...(sends.get(k) || []), c.name]);
  }
  // Only stated interactions: an issuer with no commands gets no arrow.
  for (const [k, cmds] of sends) if (cmds.length) draft.edges.push({ from: k, to: '@api', rel: 'command', label: uniq(cmds).join(', ') });
  const events = [...(model.events?.values?.() || [])].map((e) => e.name);
  draft.storeRefs.push(...events);
  draft.events = uniq(events);
  for (const v of model.views || []) {
    const k = node('read-model', 'read-model', v.name);
    draft.readModels.push({ key: k, name: v.name, context: v.context || null, sources: uniq((v.sources || []).map((s) => s.name)) });
  }
  (model.policies || []).forEach((p, i) => {
    const trigger = p.trigger?.event || null;
    const schedule = p.trigger?.schedule || null;
    const reads = uniq((p.from || []).map((f) => f.name));
    const workers = uniq((p.rules || []).map((r) => r.worker));
    const facts = (rules) => ({ calls: uniq(rules.map((r) => r.command?.name)), records: uniq(rules.flatMap((r) => (r.emits || []).map((e) => e.event))) });
    if (!workers.length) {
      // A policy with no worker is an automation, named after its policy, else its trigger or schedule.
      const labelOf = p.name || `${trigger || schedule || 'scheduled'} policy`;
      const k = node('automation', 'automation', labelOf, uniq([trigger || schedule, p.name]));
      draft.policies.push({ key: `policy:${i}`, name: p.name || null, context: p.context || null, trigger, schedule, worker: k, reads, ...facts(p.rules || []) });
      return;
    }
    for (const w of workers) {
      const k = box(w);
      const n = draft.nodes.find((x) => x.key === k);
      n.refs = uniq([...n.refs, p.name || trigger || schedule]);
      draft.policies.push({ key: `policy:${i}:${lc(w)}`, name: p.name || null, context: p.context || null, trigger, schedule, worker: k, reads, ...facts((p.rules || []).filter((r) => r.worker === w)) });
    }
  });
  for (const c of workerCalls) draft.policies.push({ key: `direct:${c.worker}:${c.command}`, name: null, context: null, trigger: null, schedule: null, worker: c.worker, reads: [], calls: [c.command], records: [] });
  // Microservice candidates: one per eventline context (a bounded context), else one per boundary for commands
  // outside any context. Each owns its commands and the events they record. Only microservices topology uses this.
  const owned = new Map();
  const serviceOf = (c) => c.context || c.boundary?.name || null;
  for (const c of model.commands || []) {
    const name = serviceOf(c);
    if (!name) continue;
    const s = owned.get(name) || owned.set(name, { boundaries: new Set(), commands: new Set(), events: new Set() }).get(name);
    s.commands.add(c.name);
    if (c.boundary?.name && c.boundary.name !== name) s.boundaries.add(c.boundary.name);
    for (const br of [...(c.branches || []), ...(c.always ? [c.always] : [])]) {
      if (br.reject) continue;
      for (const em of br.emits || []) s.events.add(em.event);
    }
  }
  draft.services = [...owned].map(([name, s]) => ({ key: key('microservice', name), label: name, boundaries: [...s.boundaries], commands: [...s.commands], events: [...s.events] }));
  // What each command records, so the graph can place recorded events in their owner's store.
  draft.commandRecords = (model.commands || []).map((c) => ({ command: c.name, records: uniq([...(c.branches || []), ...(c.always ? [c.always] : [])].filter((b) => !b.reject).flatMap((b) => (b.emits || []).map((e) => e.event))) }));
  draft.unboundCommands = uniq((model.commands || []).filter((c) => !serviceOf(c)).map((c) => c.name));
  draft.apiRefs = uniq(draft.apiRefs);
  draft.storeRefs = uniq(draft.storeRefs);
  return draft;
}

/**
 * Parses eventline text and translates it to a draft; a ParseError (numeric line) is the user's, any other throw is a bug.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (import < 300 ms)
 * - Complexity: O(parse + translate) in the model size (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 7.0 from those two; threshold <= 15
 * - Caching: none
 */
export function importEventlineDsl(dsl, { parse, name }) {
  let model, draft;
  // eventline's ParseError carries a numeric line; any other throw is a bug in the parser or the translation.
  try { model = parse(String(dsl)); draft = translateEventlineModel(model); } catch (e) { return typeof e?.line === 'number' ? fail('eventline-dsl-invalid', e.message, { name }) : unexpectedError(e); }
  // The text is kept as written so the document can show and re-translate it later.
  return ok({ source: { kind: 'eventline', name: name || model.system?.name || 'eventline-model', text: String(dsl) }, draft });
}
