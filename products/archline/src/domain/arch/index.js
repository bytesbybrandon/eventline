// .arch text in, an overlay per module, diagnostics, and the document fields the overlay decides. The parser and the
// rules are the arch extension's (extension.js).
import { MODULES, MODULE_NAMES, runArch, slicesOf, activeModules } from './extension.js';
import { readModelsOf, unrecordedFeeds, unwrittenStores } from '../data.js';
import { commandsOf } from '../load.js';
import { reactionsOf } from '../flow.js';

export const STYLE_DEFAULTS = { mode: 'eda', persistence: 'event-sourced', topology: 'monolith' };
export const DEFAULT_ARCH = `arch 1\nuses ${MODULE_NAMES.join(', ')}\n\nstyle ${STYLE_DEFAULTS.mode} ${STYLE_DEFAULTS.persistence} ${STYLE_DEFAULTS.topology}\n`;

/**
 * The names .arch text can refer to, from the imported model (none without one).
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(model), edgesOf(draft) cached per draft
 * - Cyclomatic Complexity (CC): 11 counted by hand (unwritten adds no branch); target <= 8, over target
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage); target >= 90%
 * - CRAP Score: 11.0 computed from those; threshold <= 10, over threshold
 * - Caching: none
 */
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
  unwritten: unwrittenStores(draft),
  scoped: scopedOf(draft),
});

/**
 * The names .arch text can qualify with a context (spec 009 B8): read models and commands, as { kind, key, shown, name,
 * context }, where shown is the name the model shows.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(r + c) where r = read models, c = commands
 * - Cyclomatic Complexity (CC): 3 measured, its callbacks at most 3; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const scopedOf = (draft) => [
  ...readModelsOf(draft).map((r) => ({ kind: 'read-model', key: r.key, shown: r.label, name: r.name ?? r.label, context: r.context ?? null })),
  ...(draft?.commands || []).map((c) => ({ kind: 'command', shown: c.name, name: c.bare ?? c.name, context: c.context ?? null })),
];

/**
 * The parser gives a finding its source; a rule gives it lines only.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
const toDiagnostic = ({ line = null, endLine = null, source, ...f }) => ({ ...f, source: source ?? { file: null, line, endLine } });

/**
 * Parses .arch text. The names of the imported model (see archReferences) enable reference checks; without them, only
 * the text itself is checked. `ids` alone is enough to read #id references as names. The result is usable only when `ok`
 * is true.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L + f log f) where f = findings, plus the module rules over the model names
 * - Cyclomatic Complexity (CC): 15 counted by hand (one default per model name), its callbacks at most 3; target <= 8, over target
 * - Branch Coverage: 100% measured (lcov from node --test --experimental-test-coverage); target >= 90%
 * - CRAP Score: 15.0 computed from those; threshold <= 10, over threshold
 * - Caching: none
 */
export function parseArch(text, { services = null, readModels = null, workers = null, commands = null, events = null, shards = null, reactions = null, ids = null, unfed = null, unwritten = null, scoped = null } = {}) {
  const { overlay: found, findings } = runArch(text, { services, readModels, workers, commands, events, shards, reactions, ids, unfed, unwritten, scoped });
  const diagnostics = findings.map(toDiagnostic).sort((a, b) => (a.source.line ?? 0) - (b.source.line ?? 0));
  const overlay = slicesOf(found);
  const active = activeModules(overlay);

  const fields = {
    ...STYLE_DEFAULTS, groupings: [], scaling: {}, compute: {}, target: null, zones: null, stores: [], primaries: {}, caches: {}, cdn: {}, tenancy: null,
    operations: { fallback: null, lines: [] }, workflows: {}, undos: [], deadLetter: null,
  };
  for (const m of MODULES) if (active.has(m.name)) m.resolve(overlay[m.name], fields, { scoped, ids });
  fields.groupings = fields.groupings.sort((a, b) => a.line - b.line).map(({ line, ...g }) => g);

  return { ok: !diagnostics.some((d) => d.severity === 'error'), diagnostics, overlay: { ...overlay, core: { ...overlay.core, active } }, fields };
}
