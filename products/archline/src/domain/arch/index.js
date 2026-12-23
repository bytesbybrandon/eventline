// The arch extension: .arch text in, an overlay per module, diagnostics, and the document fields the overlay decides.
import { defineExtension, diagnostic, hasErrors } from '../../kernel/index.js';
import { statements, shape, list } from './lexer.js';
import style from './modules/style.js';
import deploy from './modules/deploy.js';

export const ARCH = defineExtension({ namespace: 'arch', version: '1.0.0', modules: [style, deploy] });
const MODULES = ARCH.modules.map((m) => m.name);
// Planned modules (docs/archline-extension.md). Naming one in `uses` gets a clearer message than an unknown name.
const PLANNED = ['ops', 'data', 'geo'];
const KEYWORDS = ['arch', 'uses', ...ARCH.modules.flatMap((m) => Object.keys(m.statements))];

export const STYLE_DEFAULTS = { mode: 'eda', persistence: 'event-sourced', topology: 'monolith' };
export const DEFAULT_ARCH = `arch 1\nuses ${MODULES.join(', ')}\n\nstyle ${STYLE_DEFAULTS.mode} ${STYLE_DEFAULTS.persistence} ${STYLE_DEFAULTS.topology}\n`;

// The header (`arch 1`) and `uses` belong to the extension itself, not to a module.
function readCore(shaped, invariant) {
  const core = { arch: null, uses: null, active: new Set(MODULES) };
  shaped.forEach((st, i) => {
    if (st.keyword === 'arch') {
      if (i !== 0) return invariant('syntax', 'arch 1 goes on the first line', st);
      if (st.args.length !== 1 || st.args[0].v !== '1') return invariant('syntax', `This archline text version isn't supported; write arch 1`, st);
      core.arch = st;
    }
    if (st.keyword === 'uses') {
      if (core.uses) return invariant('duplicate-statement', `uses is already written on line ${core.uses.line}`, st);
      const names = list(st.args);
      if (!names.ok) return invariant('syntax', names.message, st);
      core.uses = st;
      core.active = new Set();
      for (const n of names.value) {
        if (MODULES.includes(n)) core.active.add(n);
        else if (PLANNED.includes(n)) invariant('unknown-module', `The ${n} module isn't available yet. This version has: ${MODULES.join(', ')}`, st);
        else invariant('unknown-module', `There is no ${n} module. archline has: ${MODULES.join(', ')}`, st);
      }
    }
  });
  for (const m of ARCH.modules) {
    if (!core.active.has(m.name)) continue;
    const missing = m.requires.find((r) => !core.active.has(r));
    if (missing) invariant('unknown-module', `The ${m.name} module needs ${missing}; add it to uses`, core.uses);
  }
  return core;
}

/**
 * Parses .arch text. `services` (the imported model's microservice candidates) enables reference checks; without
 * it, only the text itself is checked. The result is usable only when `ok` is true.
 */
export function parseArch(text, { services = null } = {}) {
  const diagnostics = [];
  const report = (rule, tier, severity, message, at) => diagnostics.push(diagnostic({
    namespace: ARCH.namespace, rule, tier, severity, message, line: at?.line ?? null, endLine: at?.endLine ?? at?.line ?? null,
  }));
  const invariant = (rule, message, at) => report(rule, 'invariant', 'error', message, at);

  const lexed = statements(text);
  for (const e of lexed.errors) invariant('syntax', e.message, e);
  const shaped = [];
  for (const st of lexed.statements) {
    const s = shape(st);
    if (s.ok) shaped.push(s);
    else invariant('syntax', s.message, s);
  }

  const core = readCore(shaped, invariant);
  const overlay = Object.fromEntries(ARCH.modules.map((m) => [m.name, m.init()]));
  for (const st of shaped) {
    if (st.keyword === 'arch' || st.keyword === 'uses') continue;
    const m = ARCH.moduleOf(st.keyword);
    if (!m) { invariant('unknown-statement', `"${st.keyword}" is not an archline statement. Statements: ${KEYWORDS.join(', ')}`, st); continue; }
    if (!core.active.has(m.name)) { invariant('unknown-statement', `${st.keyword} belongs to the ${m.name} module; add ${m.name} to uses`, st); continue; }
    m.statements[st.keyword](st, { own: overlay[m.name], fail: (message, rule = 'invalid-value') => invariant(rule, message, st) });
  }

  // A module's rules see its own overlay and the overlays of the modules it requires, nothing else.
  for (const m of ARCH.modules) {
    if (!core.active.has(m.name)) continue;
    const required = Object.fromEntries(m.requires.map((r) => [r, overlay[r]]));
    for (const rule of m.rules) {
      for (const f of rule.check({ own: overlay[m.name], required, services })) report(rule.id, rule.tier, rule.severity, f.message, f.at);
    }
  }
  diagnostics.sort((a, b) => (a.source.line ?? 0) - (b.source.line ?? 0));

  const fields = { ...STYLE_DEFAULTS, groupings: [], scaling: {} };
  for (const m of ARCH.modules) if (core.active.has(m.name)) m.resolve(overlay[m.name], fields);
  fields.groupings = fields.groupings.sort((a, b) => a.line - b.line).map(({ line, ...g }) => g);

  return { ok: !hasErrors(diagnostics), diagnostics, overlay: { core: { arch: core.arch, uses: core.uses }, ...overlay }, fields };
}
