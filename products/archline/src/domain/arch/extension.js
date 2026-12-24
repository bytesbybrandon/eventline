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

/**
 * The overlay is a flat list of statements, { module, kind, value }. A slice holds one module's, by kind: a list, or the
 * one value where a file has at most one. The header lines (`arch 1` and `uses`) are the core slice.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1), one slice per module
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const emptySlices = () => ({ core: { arch: null, uses: null, ambiguous: [] }, ...Object.fromEntries(MODULES.map((m) => [m.name, m.init()])) });

/**
 * Flattens the slices back into the overlay statements, with their lines.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = statements in the slices
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const toStatements = (slices) => Object.entries(slices).flatMap(([module, slice]) => Object.entries(slice)
  .flatMap(([kind, held]) => (Array.isArray(held) ? held : held ? [held] : [])
    .map((value) => ({ module, kind, value, line: value.line, endLine: value.endLine }))));

/**
 * Sorts an overlay's statements into one slice per module, by kind.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t) where t = overlay statements
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export function slicesOf(overlay) {
  const slices = emptySlices();
  for (const { module, kind, value } of overlay.statements) {
    if (Array.isArray(slices[module][kind])) slices[module][kind].push(value);
    else slices[module][kind] = value;
  }
  return slices;
}

/**
 * Without a `uses` line every module is on.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(m) where m = modules named on the uses line
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const activeModules = ({ core }) => new Set(core.uses?.modules ?? MODULE_NAMES);

/**
 * A module sees its own slice, the slices of the modules it requires, and the model's names; nothing else.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1), a module requires a few others
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const contextOf = (m, slices, model) => ({ own: slices[m.name], required: Object.fromEntries(m.requires.map((r) => [r, slices[r]])), ...model });

/**
 * Reads the arch and uses header lines into the core slice, reporting a misplaced version or an unknown module.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(t + m) where t = statements, m = names on the uses line
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 11; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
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

/**
 * #id names an element by its eventline id and reads as the element's current name, so a rename in eventline keeps the
 * line. An id that names no element, or several, stays as written and gets the warning an unknown name gets.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(i) where i = refs.ids
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 60% measured; target >= 90%, below target
 * - CRAP Score: 6.6 measured; threshold <= 10
 * - Caching: none
 */
function namesOf(ids) {
  const found = new Map();
  for (const { id, name } of ids || []) found.set(id, found.has(id) && found.get(id) !== name ? null : name);
  return found;
}

/**
 * A read model or command written Context.Name reads as the name the model shows, which is the plain name while only one
 * context has it (spec 009 B8). A plain name that several contexts have stays as written, and name-ambiguous lists them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(q · d) where q = scoped names, d = names sharing a plain name, copied per add
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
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
/**
 * Rewrites the #id and context-qualified names of a statement as the names the model shows, noting ambiguous ones.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(w) where w = tokens of the statement
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 5; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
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

/**
 * Parses .arch text into overlay statements, reporting lexing, shape, header and module errors.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L + i + q · d), plus the module statements and checks, i = refs.ids, q = scoped names, d = per plain name
 * - Cyclomatic Complexity (CC): 14 measured; target <= 8, over target
 * - Branch Coverage: 88.9% measured; target >= 90%, below target
 * - CRAP Score: 14.3 measured; threshold <= 10, over threshold
 * - Caching: none
 */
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

/**
 * An ambiguous name is reported once, by name-ambiguous, not also as unknown.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(a) where a = ambiguous names
 * - Cyclomatic Complexity (CC): 1 measured, its callbacks at most 3; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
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
  /**
   * Reports each name that several contexts share.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop < 50 ms at 10x)
   * - Complexity: O(t + a · c) where t = overlay statements, a = ambiguous names, c = candidates each
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  check: (view) => slicesOf(view.overlay(NAMESPACE)).core.ambiguous.map(({ name, candidates, line, endLine }) => ({
    message: `${name} is the name of ${candidates.join(' and ')}, so this line isn't used. Write one of them`, line, endLine,
  })),
}];

// `requires: { eventline }` waits for eventline to load extensions: until then no host definition exists to check the
// range against, and the kernel refuses a requirement that isn't loaded.
export const ARCH = kernel.defineExtension({ namespace: NAMESPACE, version: '1.4.0', sidecar: { parse }, rules });
const registry = kernel.createRegistry([ARCH]);

/**
 * Runs the parser and the rules over .arch text. `model` holds the names the text can refer to.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), plus the module checks and rules over the model names
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function runArch(text, model) {
  const parsed = kernel.runCarrier(registry, NAMESPACE, 'sidecar', String(text), { model, file: null });
  const { overlay } = kernel.buildOverlay(NAMESPACE, parsed.entries);
  return { overlay, findings: [...parsed.findings, ...kernel.runRules(registry, { model, overlays: { [NAMESPACE]: overlay } })] };
}
