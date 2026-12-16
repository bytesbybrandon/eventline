// Translation slice: an eventline model becomes a mode-neutral architecture draft. No ids from eventline exist,
// so draft keys are namespaced names: shortcut: renames in eventline break trace identity, upgrade when eventline has ids.
import { ok, fail } from '../domain/result.js';

const key = (role, name) => `el:${role}:${String(name).toLowerCase()}`;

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
    edge('@store', k, 'project');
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
  draft.apiRefs = [...new Set(draft.apiRefs)];
  draft.storeRefs = [...new Set(draft.storeRefs)];
  return draft;
}

// shortcut: older eventline-axi parsers accept `view` not `readmodel`; removed when archline pins eventline >= 1.16.
const normalizeDsl = (dsl) => String(dsl).replace(/^(\s*)readmodel\b/gm, '$1view');

export function importEventlineDsl(dsl, { parse, name }) {
  let model;
  try { model = parse(normalizeDsl(dsl)); } catch (e) { return fail('eventline-dsl-invalid', e.message, { name }); }
  return ok({ source: { kind: 'eventline', name: name || model.system?.name || 'eventline-model' }, draft: translateEventlineModel(model) });
}
