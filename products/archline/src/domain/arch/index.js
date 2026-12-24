// .arch text in, an overlay per module, diagnostics, and the document fields the overlay decides. The parser and the
// rules are the arch extension's (extension.js).
import { MODULES, MODULE_NAMES, runArch, slicesOf, activeModules } from './extension.js';
import { readModelsOf, unrecordedFeeds } from '../data.js';
import { commandsOf } from '../load.js';
import { reactionsOf } from '../flow.js';

export const STYLE_DEFAULTS = { mode: 'eda', persistence: 'event-sourced', topology: 'monolith' };
export const DEFAULT_ARCH = `arch 1\nuses ${MODULE_NAMES.join(', ')}\n\nstyle ${STYLE_DEFAULTS.mode} ${STYLE_DEFAULTS.persistence} ${STYLE_DEFAULTS.topology}\n`;

// The names .arch text can refer to, from the imported model (none without one).
export const archReferences = (draft) => ({
  services: draft?.services || [],
  readModels: readModelsOf(draft),
  workers: (draft?.nodes || []).filter((n) => n.role === 'worker').map((n) => n.label),
  commands: commandsOf(draft),
  events: draft?.storeRefs || [],
  shards: draft?.shards || [],
  reactions: reactionsOf(draft),
  ids: draft?.ids || [],
  unfed: unrecordedFeeds(draft),
  scoped: scopedOf(draft),
});

// The names .arch text can qualify with a context (spec 009 B8): read models and commands, as { kind, key, shown, name,
// context }, where shown is the name the model shows.
export const scopedOf = (draft) => [
  ...readModelsOf(draft).map((r) => ({ kind: 'read-model', key: r.key, shown: r.label, name: r.name ?? r.label, context: r.context ?? null })),
  ...(draft?.commands || []).map((c) => ({ kind: 'command', shown: c.name, name: c.bare ?? c.name, context: c.context ?? null })),
];

// The parser gives a finding its source; a rule gives it lines only.
const toDiagnostic = ({ line = null, endLine = null, source, ...f }) => ({ ...f, source: source ?? { file: null, line, endLine } });

/**
 * Parses .arch text. The names of the imported model (see archReferences) enable reference checks; without them, only
 * the text itself is checked. `ids` alone is enough to read #id references as names. The result is usable only when `ok`
 * is true.
 */
export function parseArch(text, { services = null, readModels = null, workers = null, commands = null, events = null, shards = null, reactions = null, ids = null, unfed = null, scoped = null } = {}) {
  const { overlay: found, findings } = runArch(text, { services, readModels, workers, commands, events, shards, reactions, ids, unfed, scoped });
  const diagnostics = findings.map(toDiagnostic).sort((a, b) => (a.source.line ?? 0) - (b.source.line ?? 0));
  const overlay = slicesOf(found);
  const active = activeModules(overlay);

  const fields = {
    ...STYLE_DEFAULTS, groupings: [], scaling: {}, compute: {}, target: null, zones: null, stores: [], primaries: {}, caches: {}, cdn: {}, tenancy: null,
    operations: { fallback: null, lines: [] }, workflows: {}, undos: [], deadLetter: null,
  };
  for (const m of MODULES) if (active.has(m.name)) m.resolve(overlay[m.name], fields, { scoped });
  fields.groupings = fields.groupings.sort((a, b) => a.line - b.line).map(({ line, ...g }) => g);

  return { ok: !diagnostics.some((d) => d.severity === 'error'), diagnostics, overlay: { ...overlay, core: { ...overlay.core, active } }, fields };
}
