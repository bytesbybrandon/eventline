// The arch namespace as a productline extension: the kernel runs the parser of .arch text and the rules, and gives both
// a read-only model (see archReferences). An extension has no parts of its own in the kernel, so modules are ours: each
// owns its statements, its slice of the overlay, checks of the text and rules about the design.
//
// The kernel is CommonJS and Node can't see its names from an import, so it is imported whole.
import kernel from '@productline/kernel';
import { statements, shape, list } from './lexer.js';
import { RULES } from './rules.js';
import style from './modules/style.js';
import deploy from './modules/deploy.js';
import data from './modules/data.js';
import ops from './modules/ops.js';
import flow from './modules/flow.js';

export const NAMESPACE = 'arch';
// In dependency order: a module requires only modules listed before it.
export const MODULES = [style, deploy, data, ops, flow];
export const MODULE_NAMES = MODULES.map((m) => m.name);
// Planned modules (docs/archline-extension.md). Naming one in `uses` gets a clearer message than an unknown name.
const PLANNED = ['geo'];
const OWNERS = new Map(MODULES.flatMap((m) => Object.keys(m.statements).map((keyword) => [keyword, m])));
const KEYWORDS = ['arch', 'uses', ...OWNERS.keys()];

// The overlay is a flat list of statements, { module, kind, value }. A slice holds one module's, by kind: a list, or the
// one value where a file has at most one. The header lines (`arch 1` and `uses`) are the core slice.
const emptySlices = () => ({ core: { arch: null, uses: null, ambiguous: [] }, ...Object.fromEntries(MODULES.map((m) => [m.name, m.init()])) });

const toStatements = (slices) => Object.entries(slices).flatMap(([module, slice]) => Object.entries(slice)
  .flatMap(([kind, held]) => (Array.isArray(held) ? held : held ? [held] : [])
    .map((value) => ({ module, kind, value, line: value.line, endLine: value.endLine }))));

export function slicesOf(overlay) {
  const slices = emptySlices();
  for (const { module, kind, value } of overlay.statements) {
    if (Array.isArray(slices[module][kind])) slices[module][kind].push(value);
    else slices[module][kind] = value;
  }
  return slices;
}

// Without a `uses` line every module is on.
export const activeModules = ({ core }) => new Set(core.uses?.modules ?? MODULE_NAMES);

// A module sees its own slice, the slices of the modules it requires, and the model's names; nothing else.
const contextOf = (m, slices, model) => ({ own: slices[m.name], required: Object.fromEntries(m.requires.map((r) => [r, slices[r]])), ...model });

function readCore(shaped, core, fail) {
  shaped.forEach((st, i) => {
    const at = { line: st.line, endLine: st.endLine };
    if (st.keyword === 'arch') {
      if (i !== 0) return fail('arch 1 goes on the first line', st);
      if (st.args.length !== 1 || st.args[0].v !== '1') return fail(`This archline text version isn't supported; write arch 1`, st);
      core.arch = at;
    }
    if (st.keyword === 'uses') {
      if (core.uses) return fail(`uses is already written on line ${core.uses.line}`, st);
      const names = list(st.args);
      if (!names.ok) return fail(names.message, st);
      core.uses = { modules: names.value.filter((n) => MODULE_NAMES.includes(n)), ...at };
      for (const n of names.value) {
        if (PLANNED.includes(n)) fail(`The ${n} module isn't available yet. This version has: ${MODULE_NAMES.join(', ')}`, st);
        else if (!MODULE_NAMES.includes(n)) fail(`There is no ${n} module. archline has: ${MODULE_NAMES.join(', ')}`, st);
      }
    }
  });
}

// #id names an element by its eventline id and reads as the element's current name, so a rename in eventline keeps the
// line. An id that names no element, or several, stays as written and gets the warning an unknown name gets.
function namesOf(ids) {
  const found = new Map();
  for (const { id, name } of ids || []) found.set(id, found.has(id) && found.get(id) !== name ? null : name);
  return found;
}

// A read model or command written Context.Name reads as the name the model shows, which is the plain name while only one
// context has it (spec 009 B8). A plain name that several contexts have stays as written, and name-ambiguous lists them.
function scopesOf(scoped) {
  const shown = new Set();
  const qualified = new Map();
  const plain = new Map();
  for (const x of scoped || []) {
    shown.add(x.shown.toLowerCase());
    if (x.context) qualified.set(`${x.context}.${x.name}`.toLowerCase(), x.shown);
    const k = x.name.toLowerCase();
    plain.set(k, [...new Set([...(plain.get(k) || []), x.shown])]);
  }
  return { shown, qualified, plain };
}

const NAME = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
function withNames(st, names, scopes, ambiguous) {
  const scoped = (v) => {
    const k = v.toLowerCase();
    if (scopes.shown.has(k)) return null;
    if (scopes.qualified.has(k)) return scopes.qualified.get(k);
    const candidates = scopes.plain.get(k);
    if (candidates?.length > 1) ambiguous.push({ name: v, candidates, line: st.line, endLine: st.endLine });
    return null;
  };
  const named = (t) => (t.t !== 'word' && t.t !== 'str' ? null : t.t === 'word' && t.v.startsWith('#') ? names.get(t.v.slice(1)) : scoped(t.v));
  // The first word is the keyword.
  const tokens = st.tokens.map((t, i) => {
    const name = i > 0 && named(t);
    return name ? { ...t, t: NAME.test(name) ? 'word' : 'str', v: name } : t;
  });
  return { ...st, tokens };
}

function parse(text, ctx) {
  const fail = (message, at) => ctx.report({ message, line: at.line, endLine: at.endLine });
  const lexed = statements(text);
  for (const e of lexed.errors) fail(e.message, e);
  const names = namesOf(ctx.model.ids);
  const scopes = scopesOf(ctx.model.scoped);
  const shaped = [];
  const slices = emptySlices();
  for (const st of lexed.statements) {
    const s = shape(withNames(st, names, scopes, slices.core.ambiguous));
    if (s.ok) shaped.push(s);
    else fail(s.message, s);
  }

  readCore(shaped, slices.core, fail);
  const active = activeModules(slices);
  const on = MODULES.filter((m) => active.has(m.name));
  for (const m of on) {
    const missing = m.requires.find((r) => !active.has(r));
    if (missing) fail(`The ${m.name} module needs ${missing}; add it to uses`, slices.core.uses);
  }
  for (const st of shaped) {
    if (st.keyword === 'arch' || st.keyword === 'uses') continue;
    const m = OWNERS.get(st.keyword);
    if (!m) fail(`"${st.keyword}" is not an archline statement. Statements: ${KEYWORDS.join(', ')}`, st);
    else if (!active.has(m.name)) fail(`${st.keyword} belongs to the ${m.name} module; add ${m.name} to uses`, st);
    else m.statements[st.keyword](st, { own: slices[m.name], fail: (message) => fail(message, st) });
  }
  for (const m of on) for (const check of m.checks) for (const f of check(contextOf(m, slices, ctx.model))) fail(f.message, f.at);
  return toStatements(slices);
}

// An ambiguous name is reported once, by name-ambiguous, not also as unknown.
const ambiguousIn = (slices, { message, at }) => slices.core.ambiguous.some((a) => a.line === at?.line && message.startsWith(`${a.name} `));
const ruleIds = [...new Set(MODULES.flatMap((m) => m.rules.map((r) => r.id)))];
const rules = [...ruleIds.map((id) => ({
  id, tier: 'extension', ...RULES[id],
  check(view) {
    const slices = slicesOf(view.overlay(NAMESPACE));
    return MODULES.flatMap((m) => m.rules.filter((r) => r.id === id).flatMap((r) => r.check(contextOf(m, slices, view.model))))
      .filter((f) => id !== 'unknown-reference' || !ambiguousIn(slices, f))
      .map(({ message, at }) => ({ message, line: at?.line ?? null, endLine: at?.endLine ?? null }));
  },
})), {
  id: 'name-ambiguous', tier: 'extension', ...RULES['name-ambiguous'],
  check: (view) => slicesOf(view.overlay(NAMESPACE)).core.ambiguous.map(({ name, candidates, line, endLine }) => ({
    message: `${name} is the name of ${candidates.join(' and ')}, so this line isn't used. Write one of them`, line, endLine,
  })),
}];

// `requires: { eventline }` waits for eventline to load extensions: until then no host definition exists to check the
// range against, and the kernel refuses a requirement that isn't loaded.
export const ARCH = kernel.defineExtension({ namespace: NAMESPACE, version: '1.4.0', sidecar: { parse }, rules });
const registry = kernel.createRegistry([ARCH]);

/** Runs the parser and the rules over .arch text. `model` holds the names the text can refer to. */
export function runArch(text, model) {
  const parsed = kernel.runCarrier(registry, NAMESPACE, 'sidecar', String(text), { model, file: null });
  const { overlay } = kernel.buildOverlay(NAMESPACE, parsed.entries);
  return { overlay, findings: [...parsed.findings, ...kernel.runRules(registry, { model, overlays: { [NAMESPACE]: overlay } })] };
}
