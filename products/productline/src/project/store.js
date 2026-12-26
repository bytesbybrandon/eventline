// Projects over an injected storage, as eventline's records (spec 069, "Lane C1: the store contract").
// eventline's own store (products/eventline/site/app/store.js) cannot write `project`, so this store reads, merges and
// writes the record itself and keeps every field it does not own; test/contract.test.js runs both on one storage.
import { MODEL, INDEX, META, ARCHLINE_DOCUMENT, TIMELINE_LIMIT, modelName, sameText, checkProject, architectureOn, equal } from './record.js';
import { DEFAULT_ARCH } from 'archline-axi';
import { drawable } from './architecture.js';

const FAIL = { ok: false, reason: 'storage' };
const DELETED = { ok: false, reason: 'deleted' };
const PRACTICE = { ok: false, reason: 'practice' };
const isActive = (m) => m.practice && (m.practice.status === 'running' || m.practice.status === 'paused');

// Per box: a box this tab moved (or removed) against the base wins; every other box is the stored one.
function mergePositions(b = {}, n = {}, s = {}) {
  const out = { ...s };
  for (const k of new Set([...Object.keys(b), ...Object.keys(n)])) {
    if (equal(b[k], n[k])) continue;
    if (k in n) out[k] = n[k]; else delete out[k];
  }
  return out;
}

// By id: entries this tab removed are removed, entries it appended are appended, the others' entries are kept.
function mergeTimeline(b = [], n = [], s = []) {
  const ids = (xs) => new Set(xs.map((e) => e.id));
  const inBase = ids(b);
  const inNext = ids(n);
  const kept = s.filter((e) => !inBase.has(e.id) || inNext.has(e.id));
  const have = ids(kept);
  return [...kept, ...n.filter((e) => !inBase.has(e.id) && !have.has(e.id))].slice(-TIMELINE_LIMIT);
}

// A kept part: absent stays absent when it would be empty, as a new Architecture part has no positions or timeline.
function keepShape(a, s) {
  if (!Object.keys(a.positions).length && !s.positions) delete a.positions;
  if (!a.timeline.length && !s.timeline) delete a.timeline;
  return a;
}

function mergeArchitecture(b, n, s) {
  // Absent in next: removed by this tab when the base had it (undo of the first Add), else never touched here.
  if (!n) return b ? undefined : s;
  b ??= {};
  if (!s) return n;
  const a = { ...s, on: n.on !== b.on ? n.on : s.on, positions: mergePositions(b.positions, n.positions, s.positions), timeline: mergeTimeline(b.timeline, n.timeline, s.timeline) };
  if (n.text !== b.text && n.text !== s.text) Object.assign(a, { text: n.text, rev: s.rev + 1 });
  return keepShape(a, s);
}

// Storage has no lock, so two tabs that save in the same instant write the same rev. The one overwritten shows by its text only.
const overwritten = (b, s) => s.rev === b.rev && s.text !== b.text;
// Both tabs changed one text, to different texts; the stored rev, or the text under the same rev, shows the other tab's change.
const clash = (b, n, s) => n.text !== s.text && ((n.text !== b.text && s.rev !== b.rev) || overwritten(b, s));

function conflicts(b, n, s) {
  const parts = [];
  if (clash(b, n, s)) parts.push('model');
  const [na, sa] = [n.project?.architecture, s.project?.architecture];
  if (na && sa && clash(b.project?.architecture ?? {}, na, sa)) parts.push('architecture');
  return parts;
}

// A user-set name wins; a name that follows the text keeps following it.
function nameOf(b, n, s, text) {
  const typed = n.name !== b.name && !(b.name === modelName(b.text) && n.name === modelName(n.text));
  if (typed) return n.name;
  return s.name === modelName(s.text) ? modelName(text) : s.name;
}

// Turned on and never changed: the default text, no positions and no timeline.
const untouched = (a) => a.on === true && a.text === DEFAULT_ARCH && !Object.keys(a.positions ?? {}).length && !(a.timeline ?? []).length;

function sameArchitecture(m, a) {
  if (!a) return true;
  const mine = m.project?.architecture;
  return mine?.on === true && sameText(mine.text, a.text) && equal(mine.positions ?? {}, a.positions ?? {});
}

export function createProjectStore(storage, deps) {
  function readJson(key) {
    try {
      const raw = storage.getItem(key);
      return raw == null ? null : JSON.parse(raw);
    } catch { return null; }
  }
  function write(key, value) {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }
  function get(id) {
    const m = readJson(MODEL + id);
    return m && typeof m === 'object' && m.id === id && typeof m.text === 'string' ? m : null;
  }
  // The index is a hint, as in eventline's store: model keys missing from it are recovered, in id order.
  function ids() {
    const idx = readJson(INDEX);
    let list = Array.isArray(idx) ? idx : [];
    const orphans = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        const id = k && k.startsWith(MODEL) ? k.slice(MODEL.length) : null;
        if (id && !list.includes(id)) orphans.push(id);
      }
    } catch { return list; }
    if (!orphans.length && Array.isArray(idx)) return list;
    list = list.concat(orphans.sort());
    write(INDEX, list);
    return list;
  }
  // Model entry first, index second, so an interrupted write leaves a model the index recovery finds.
  function insert(m) {
    if (!write(MODEL + m.id, m)) return FAIL;
    const list = ids();
    if (!list.includes(m.id) && !write(INDEX, list.concat(m.id))) {
      try { storage.removeItem(MODEL + m.id); } catch { /* the index recovery finds it */ }
      return FAIL;
    }
    return { ok: true, record: m };
  }
  function put(m) {
    const next = { ...m, updatedAt: deps.now() };
    return write(MODEL + m.id, next) ? { ok: true, record: next } : FAIL;
  }
  // drawn: dropped while no aspect is on or the text draws; else the stored text when it drew, else the stored drawn.
  function withDrawn(project, text, stored) {
    const p = { ...project };
    delete p.drawn;
    if (!architectureOn({ project: p }) || drawable(text, deps.parse)) return p;
    const last = drawable(stored.text, deps.parse) ? stored.text : stored.project?.drawn;
    if (typeof last === 'string') p.drawn = last;
    return p;
  }
  function mergeProject(base, next, stored, text) {
    if (!next.project && !stored.project) return undefined;
    if (stored.project && !checkProject(stored.project).ok) return stored.project;
    // Only Architecture and drawn are this store's to change; every other key of project stays as stored (FR-006).
    const p = { ...stored.project, v: 1 };
    p.architecture = mergeArchitecture(base.project?.architecture, next.project?.architecture, stored.project?.architecture);
    if (!p.architecture) delete p.architecture;
    return withDrawn(p, text, stored);
  }
  function merge(base, next, stored) {
    const text = next.text !== base.text ? next.text : stored.text;
    const m = { ...stored, text, rev: text !== stored.text ? stored.rev + 1 : stored.rev, name: nameOf(base, next, stored, text) };
    const project = mergeProject(base, next, stored, text);
    if (project) m.project = project; else delete m.project;
    return m;
  }
  // A changed project part is refused while the stored one is newer or damaged; a model edit still goes through.
  function blocked(base, next, stored) {
    if (stored.practice) return PRACTICE;
    const check = stored.project ? checkProject(stored.project) : { ok: true };
    return !check.ok && !equal(base.project, next.project) ? check : null;
  }
  function fresh({ name, text, project }) {
    const t = deps.now();
    const m = { id: deps.uuid(), name: name || modelName(text), text, rev: 1, createdAt: t, updatedAt: t };
    if (project) m.project = project;
    return m;
  }
  const records = () => ids().map(get).filter(Boolean).reverse().sort((a, b) => b.updatedAt - a.updatedAt);

  const store = {
    get,
    records,
    list: () => records().map(({ text, ...summary }) => summary),
    open(id) {
      const record = get(id);
      if (!record) return DELETED;
      if (isActive(record)) return PRACTICE;
      return { ok: true, record, readOnly: Boolean(record.practice), project: record.project ? checkProject(record.project) : null };
    },
    create: (fields) => insert(fresh(fields)),
    duplicate(id) {
      const m = get(id);
      // Every part comes with the copy; a practice attempt's copy is an ordinary project (spec 074 FR-015, FR-019).
      return m ? insert(fresh({ name: `${m.name} copy`, text: m.text, project: m.practice ? undefined : m.project })) : DELETED;
    },
    // A write from `base` (the record this tab last read) to `next`; see the merge table in the spec.
    write(base, next) {
      const stored = get(base.id);
      if (!stored) return DELETED;
      const refused = blocked(base, next, stored);
      if (refused) return refused;
      const parts = conflicts(base, next, stored);
      if (parts.length) return { ok: false, reason: 'conflict', parts, current: stored };
      return put(merge(base, next, stored));
    },
    // The parts of `base`, this tab's last save, whose text another tab saved over in the same instant.
    lost(base) {
      const stored = get(base.id);
      return stored ? conflicts(base, base, stored) : [];
    },
    // Undo and redo: the change from `from` to `to`, applied onto the stored record. No conflict check, because a text
    // change from another tab clears the undo list (FR-023); other parts merge as in write.
    apply(from, to) {
      const stored = get(from.id);
      if (!stored) return DELETED;
      return blocked(from, to, stored) ?? put(merge(from, to, stored));
    },
    // The stored version is saved as a new project, all its parts with it; then this tab's version replaces it.
    keepMine(next) {
      const current = get(next.id);
      if (!current) return DELETED;
      const copy = insert(fresh({ name: `${current.name} (other tab)`, text: current.text, project: current.project }));
      return copy.ok ? store.write(current, next) : copy;
    },
    loadTheirs: (id) => store.open(id),
    discardProject(id) {
      const m = get(id);
      if (!m) return DELETED;
      const { project, ...rest } = m;
      return put(rest);
    },
    remove(id) {
      const m = get(id);
      if (!m) return DELETED;
      try {
        storage.removeItem(MODEL + id);
        write(INDEX, ids().filter((x) => x !== id));
      } catch { return FAIL; }
      return { ok: true, restore: () => insert(m) };
    },
    // A saved project with the same name, text and, when given, the same Architecture text and positions (FR-030).
    findSame(candidate) {
      return records().find((m) => !m.practice && m.name === candidate.name && sameText(m.text, candidate.text) && sameArchitecture(m, candidate.project?.architecture)) ?? null;
    },
    // FR-040: never a practice record; a hidden Architecture counts as one, an untouched default one that is on does not;
    // a project with an untouched Architecture wins over one with none, then the most recently updated.
    matchForArchline(text) {
      const open = records().filter((m) => !m.practice && sameText(m.text, text) && (!m.project?.architecture || untouched(m.project.architecture)));
      return open.find((m) => m.project?.architecture) ?? open[0] ?? null;
    },
    archlineDocument() {
      try { return storage.getItem(ARCHLINE_DOCUMENT); } catch { return null; }
    },
    meta() {
      const m = readJson(META);
      return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    },
    setMeta(fields) {
      const next = { ...store.meta(), ...fields };
      return write(META, next) ? { ok: true, meta: next } : FAIL;
    },
  };
  return store;
}
