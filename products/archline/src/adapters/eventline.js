// Translation slice: an eventline model becomes a mode-neutral architecture draft. No ids from eventline exist,
// so draft keys are namespaced names: shortcut: renames in eventline break trace identity, upgrade when eventline has ids.
import { ok, fail } from '../domain/result.js';

export const elementKey = (role, name) => `el:${role}:${String(name).toLowerCase()}`;
const key = elementKey;

export function translateEventlineModel(model) {
  const draft = { nodes: [], edges: [], groups: [], apiRefs: [], storeRefs: [] };
  const services = new Set((model.services || []).map((s) => String(s.name).toLowerCase()));
  const isService = (name) => services.has(String(name).toLowerCase());
  const node = (role, kind, name, refs = [name]) => {
    const k = key(role, name);
    const ex = draft.nodes.find((n) => n.key === k);
    if (ex) ex.refs = [...new Set([...ex.refs, ...refs])];
    else draft.nodes.push({ key: k, role, kind, label: String(name), refs: [...refs] });
    return k;
  };
  const participant = (name) => (isService(name) ? node('service', 'service', name) : node('actor', 'client', name));
  const edge = (from, to, rel, label = rel) => draft.edges.push({ from, to, rel, label });
  let usesStore = false;

  for (const s of model.services || []) node('service', 'service', s.name);
  // One edge per participant into the API, labelled with the commands it sends.
  const sends = new Map();
  for (const a of model.actors || []) sends.set(node('actor', 'client', a.name), []);
  for (const b of model.boundaries || []) {
    if (!draft.groups.some((g) => g.label === b.name)) draft.groups.push({ key: key('boundary', b.name), label: b.name });
    draft.apiRefs.push(b.name);
  }
  for (const c of model.commands || []) {
    draft.apiRefs.push(c.name);
    if (!c.actor) continue;
    const k = participant(c.actor);
    sends.set(k, [...(sends.get(k) || []), c.name]);
  }
  for (const [k, cmds] of sends) edge(k, '@api', 'command', cmds.length ? cmds.join(', ') : 'command');
  const events = [...(model.events?.values?.() || [])].map((e) => e.name);
  if (events.length) { usesStore = true; draft.storeRefs.push(...events); }
  for (const v of model.views || []) {
    const k = node('read-model', 'read-model', v.name);
    usesStore = true;
    // The events it reads, so a microservice split can project it from the stores that record them.
    draft.edges.push({ from: '@store', to: k, rel: 'project', label: 'project', events: (v.sources || []).map((s) => s.name) });
    edge(k, '@api', 'query', 'query');
  }
  for (const p of model.policies || []) {
    const name = p.name || p.trigger?.event || 'policy';
    const trigger = p.trigger?.event;
    const workers = [...new Set((p.rules || []).map((r) => r.worker).filter(Boolean))];
    for (const w of workers.length ? workers : [name]) {
      const k = isService(w) ? node('service', 'service', w, [w, name]) : node('worker', 'worker', w, [w, name]);
      if (trigger) { usesStore = true; draft.storeRefs.push(trigger); }
      edge('@store', k, 'trigger', trigger || 'schedule');
      edge(k, '@api', 'invoke', 'invoke');
      const cmd = (p.rules || []).find((r) => r.worker === w && r.command?.name)?.command?.name;
      if (cmd) edge(k, '@api', 'call', cmd);
    }
  }
  if (usesStore) edge('@api', '@store', 'append');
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
  // Events a context's policies record belong to that context's service too.
  for (const p of model.policies || []) {
    const s = p.context && owned.get(p.context);
    if (s) for (const r of p.rules || []) for (const em of r.emits || []) s.events.add(em.event);
  }
  draft.services = [...owned].map(([name, s]) => ({ key: key('microservice', name), label: name, boundaries: [...s.boundaries], commands: [...s.commands], events: [...s.events] }));
  draft.unboundCommands = [...new Set((model.commands || []).filter((c) => !serviceOf(c)).map((c) => c.name))];
  draft.apiRefs = [...new Set(draft.apiRefs)];
  draft.storeRefs = [...new Set(draft.storeRefs)];
  return draft;
}

// shortcut: older eventline-axi parsers accept `view` not `readmodel`; removed when archline pins eventline >= 1.16.
const normalizeDsl = (dsl) => String(dsl).replace(/^(\s*)readmodel\b/gm, '$1view');

export function importEventlineDsl(dsl, { parse, name }) {
  let model;
  try { model = parse(normalizeDsl(dsl)); } catch (e) { return fail('eventline-dsl-invalid', e.message, { name }); }
  // The text is kept as written so the document can show and re-translate it later.
  return ok({ source: { kind: 'eventline', name: name || model.system?.name || 'eventline-model', text: String(dsl) }, draft: translateEventlineModel(model) });
}
