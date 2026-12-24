// Decider over the archline document: decide(state, command) -> Result<events>, evolve(state, event) -> state.
// Pure: ids and timestamps arrive inside the command.
//
// Version 7: the .arch text (`arch`) is the source of truth for style, groupings, fixed instance counts, runtimes,
// stores, caches and operation loads. `mode`, `persistence`, `topology`, `groupings`, `scaling`, `compute`, `stores`,
// `primaries`, `caches`, `operations`, `target`, `zones` and the rest are what that text decides, recomputed whenever it
// changes (and by the codec on load), so readers can keep using them; they are never saved. UI choices are written into
// the text as line edits. `archOverlay` is the parse of that text, also never saved, so a line edit finds its lines
// without a second parse (#251).
import { fail } from './result.js';
import { parseArch, DEFAULT_ARCH } from './arch/index.js';
import { setStyle, addGrouping, removeGrouping, setScale, removeScale, setRun, setTarget, setZones, setStore, removeStore, setPrimary, setCache, setCdn, setTenancy, setDefaultLoad, setResponseTime, setOperation, setFailure, setWorkflow, setUndo, setDeadLetter, clearDeployment } from './arch/edit.js';
import { GROUP_LABEL_MAX } from './arch/groupings.js';
import { refsOf, serviceName, targetName } from './commands/services.js';
import { decideImportDraft, DRAFT_IMPORTED } from './commands/import-draft.js';
import { decideUpdateModel, MODEL_UPDATED } from './commands/update-model.js';
import { decideChangeStyle, STYLE_CHANGED } from './commands/change-style.js';
import { decideChangePersistence, PERSISTENCE_CHANGED } from './commands/change-persistence.js';
import { decideChangeTopology, TOPOLOGY_CHANGED } from './commands/change-topology.js';
import { decideGroupServices, SERVICES_GROUPED } from './commands/group-services.js';
import { decideUngroupServices, SERVICES_UNGROUPED } from './commands/ungroup-services.js';
import { decideScaleService, SERVICE_SCALED } from './commands/scale-service.js';
import { decideResetServiceScale, SERVICE_SCALE_RESET } from './commands/reset-service-scale.js';
import { decideSetRuntime, RUNTIME_SET } from './commands/set-runtime.js';
import { decideSetStore, STORE_SET } from './commands/set-store.js';
import { decideRemoveStore, STORE_REMOVED } from './commands/remove-store.js';
import { decideSetPrimary, PRIMARY_SET } from './commands/set-primary.js';
import { decideSetCache, CACHE_SET } from './commands/set-cache.js';
import { decideSetDefaultLoad, DEFAULT_LOAD_SET } from './commands/set-default-load.js';
import { decideSetTarget, TARGET_SET } from './commands/set-target.js';
import { decideSetZones, ZONES_SET } from './commands/set-zones.js';
import { decideSetResponseTime, RESPONSE_TIME_SET } from './commands/set-response-time.js';
import { decideSetOperation, OPERATION_SET } from './commands/set-operation.js';
import { decideSetCdn, CDN_SET } from './commands/set-cdn.js';
import { decideSetTenancy, TENANCY_SET } from './commands/set-tenancy.js';
import { decideSetFailure, FAILURE_SET } from './commands/set-failure.js';
import { decideSetDeadLetter, DEAD_LETTER_SET } from './commands/set-dead-letter.js';
import { decideSetWorkflow, WORKFLOW_SET } from './commands/set-workflow.js';
import { decideSetUndo, UNDO_SET } from './commands/set-undo.js';
import { decideEditArch, ARCH_EDITED } from './commands/edit-arch.js';

export { GROUP_LABEL_MAX };
export { DRAFT_IMPORTED, MODEL_UPDATED, STYLE_CHANGED, PERSISTENCE_CHANGED, TOPOLOGY_CHANGED, SERVICES_GROUPED, SERVICES_UNGROUPED, SERVICE_SCALED, SERVICE_SCALE_RESET, RUNTIME_SET, STORE_SET, STORE_REMOVED, PRIMARY_SET, CACHE_SET, DEFAULT_LOAD_SET, TARGET_SET, ZONES_SET, RESPONSE_TIME_SET, OPERATION_SET, CDN_SET, TENANCY_SET, FAILURE_SET, DEAD_LETTER_SET, WORKFLOW_SET, UNDO_SET, ARCH_EDITED };

export const DOC_VERSION = 7;

/**
 * Sets the .arch text, the fields it decides and its overlay; the draft's ids let lines name elements as #id. A caller
 * that already parsed the text passes the parse to skip a second one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): at most one parse, whose overlay the edit helpers reuse for the next change (#251)
 * - Cyclomatic Complexity (CC): 2 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two; threshold <= 10
 * - Caching: none
 */
export const withArch = (state, text, parsed = parseArch(text, refsOf(state))) => ({ ...state, arch: text, archOverlay: parsed.overlay, ...parsed.fields });

/**
 * The state of a new document: no draft, no positions, no history, and the default .arch text.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1), one parse of the fixed default text with no draft
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
export function initialState() {
  return withArch({ version: DOC_VERSION, draft: null, positions: {}, history: [] }, DEFAULT_ARCH);
}

// Each command decides in its own slice under ./commands/ (spec 008). A Map never coerces its key and has no
// inherited entries, so only the command types below find a decision.
const DECISIONS = new Map([
  ['ImportDraft', decideImportDraft],
  ['UpdateModel', decideUpdateModel],
  ['ChangeStyle', decideChangeStyle],
  ['ChangePersistence', decideChangePersistence],
  ['ChangeTopology', decideChangeTopology],
  ['GroupServices', decideGroupServices],
  ['UngroupServices', decideUngroupServices],
  ['ScaleService', decideScaleService],
  ['ResetServiceScale', decideResetServiceScale],
  ['SetRuntime', decideSetRuntime],
  ['SetStore', decideSetStore],
  ['RemoveStore', decideRemoveStore],
  ['SetPrimary', decideSetPrimary],
  ['SetCache', decideSetCache],
  ['SetDefaultLoad', decideSetDefaultLoad],
  ['SetTarget', decideSetTarget],
  ['SetZones', decideSetZones],
  ['SetResponseTime', decideSetResponseTime],
  ['SetOperation', decideSetOperation],
  ['SetCdn', decideSetCdn],
  ['SetTenancy', decideSetTenancy],
  ['SetFailure', decideSetFailure],
  ['SetDeadLetter', decideSetDeadLetter],
  ['SetWorkflow', decideSetWorkflow],
  ['SetUndo', decideSetUndo],
  ['EditArch', decideEditArch],
]);

/**
 * Decides the events one command records, or the business rejection it gets, by dispatching to the command's slice.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) for the Map lookup, plus the cost of the command's decision (see its slice)
 * - Cyclomatic Complexity (CC): 2 measured by `npm run measure` (Dyad's switch had 27 cases); target <= 8
 * - Branch Coverage: 100% measured by `npm run measure`; target >= 90%
 * - CRAP Score: 2.0 measured from those two; threshold <= 10
 * - Caching: none
 */
export function decide(state, command) {
  const meta = { id: command.id, at: command.at };
  const decision = DECISIONS.get(command.type);
  if (!decision) return fail('command-unknown', `unknown command: ${command.type}`, { type: command.type });
  return decision(state, command, meta);
}

/**
 * The style axes of a state: mode, persistence and topology.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const styleOf = (state) => ({ mode: state.mode, persistence: state.persistence, topology: state.topology });
/**
 * An evolution that rewrites the text: edit(state, event) gives the new text, from the overlay of the current one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) to build, the evolution it returns is O(L + model), one edit and one parse
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const rewrite = (edit) => (state, event) => withArch(state, edit(state, event, state.archOverlay));
/**
 * An evolution that rewrites the style line with one axis taken from the event.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) to build, the evolution it returns is O(L + model), one edit and one parse
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const restyle = (axis) => rewrite((state, event, o) => setStyle(state.arch, { ...styleOf(state), [axis]: event[axis] }, o));

/**
 * What each event does to the state, one function per event (#251).
 *
 * # Performance & Risk Budget, for each evolution below
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text) with one parse of the new text, the edit reusing the overlay of the current one
 * - Cyclomatic Complexity (CC): 1 each counted by hand; target <= 8
 * - Branch Coverage: 100% each from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 1.0 each from those two; threshold <= 10
 * - Caching: none
 */
const EVOLUTIONS = new Map([
  [DRAFT_IMPORTED, (state, event) => ({ ...withArch({ ...state, draft: { source: event.source, ...event.draft } }, clearDeployment(state.arch, state.archOverlay)), positions: {}, history: [] })],
  // Groupings and instance counts naming services the new model no longer has stay in the text; nothing uses them.
  // The text is read again, since an #id may now name an element that was renamed.
  [MODEL_UPDATED, (state, event) => withArch({ ...state, draft: { source: event.source, ...event.draft } }, state.arch)],
  [STYLE_CHANGED, restyle('mode')],
  [PERSISTENCE_CHANGED, restyle('persistence')],
  [TOPOLOGY_CHANGED, restyle('topology')],
  [SERVICES_GROUPED, rewrite((s, e, o) => addGrouping(s.arch, { label: e.label, share: e.share, names: e.services.map((k) => serviceName(s, k)) }, refsOf(s), o))],
  [SERVICES_UNGROUPED, rewrite((s, e, o) => removeGrouping(s.arch, e.groupId, o))],
  [SERVICE_SCALED, rewrite((s, e, o) => setScale(s.arch, e.service, targetName(s, e.service), e.instances, refsOf(s), o))],
  [SERVICE_SCALE_RESET, rewrite((s, e, o) => removeScale(s.arch, e.service, refsOf(s), o))],
  [RUNTIME_SET, rewrite((s, e, o) => setRun(s.arch, e.target, e.label, e.on, refsOf(s), o))],
  [STORE_SET, rewrite((s, e, o) => setStore(s.arch, { id: e.storeId, label: e.label, names: e.names, kind: e.kind, shard: e.shard, replicas: e.replicas }, refsOf(s), o))],
  [STORE_REMOVED, rewrite((s, e, o) => removeStore(s.arch, e.storeId, o))],
  [PRIMARY_SET, rewrite((s, e, o) => setPrimary(s.arch, e.target, e.label, { kind: e.kind, shard: e.shard, replicas: e.replicas, relay: e.relay }, refsOf(s), o))],
  [CACHE_SET, rewrite((s, e, o) => setCache(s.arch, e.readModel, e.label, e.cache, refsOf(s), o))],
  [DEFAULT_LOAD_SET, rewrite((s, e, o) => setDefaultLoad(s.arch, e.scale, o))],
  [TARGET_SET, rewrite((s, e, o) => setTarget(s.arch, e.target, o))],
  [ZONES_SET, rewrite((s, e, o) => setZones(s.arch, e.zones, o))],
  [RESPONSE_TIME_SET, rewrite((s, e, o) => setResponseTime(s.arch, e.slo, o))],
  [OPERATION_SET, rewrite((s, e, o) => setOperation(s.arch, { kind: e.kind, name: e.operation, scale: e.scale, consistency: e.consistency }, refsOf(s), o))],
  [CDN_SET, rewrite((s, e, o) => setCdn(s.arch, e.readModel, e.label, e.cdn, refsOf(s), o))],
  [TENANCY_SET, rewrite((s, e, o) => setTenancy(s.arch, e.tenancy, o))],
  [FAILURE_SET, rewrite((s, e, o) => setFailure(s.arch, { kind: e.kind, name: e.operation, options: e.options }, refsOf(s), o))],
  [DEAD_LETTER_SET, rewrite((s, e, o) => setDeadLetter(s.arch, e.after, o))],
  [WORKFLOW_SET, rewrite((s, e, o) => setWorkflow(s.arch, e.workflow, e.style, refsOf(s), o))],
  [UNDO_SET, rewrite((s, e, o) => setUndo(s.arch, e.command, e.by, refsOf(s), o))],
  [ARCH_EDITED, (state, event) => withArch(state, event.text)],
]);

/**
 * The evolution of an event that changes nothing: the state as it is.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
const unchanged = (state) => state;

/**
 * Folds one event into the state by dispatching to its evolution; any other event leaves the state as it is, as in Dyad.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) for the Map lookup, plus the evolution's cost: one .arch parse for an event that changes the text
 * - Cyclomatic Complexity (CC): 2 counted by hand (`??` counts as a branch; Dyad's switch had 27 cases); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two; threshold <= 10
 * - Caching: none
 */
export function evolve(state, event) {
  return (EVOLUTIONS.get(event.name) ?? unchanged)(state, event);
}

/**
 * Folds events into a state, the initial one by default.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(V · (L + model)) where V = events, one .arch parse per event that changes the text
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
export const replay = (events, state = initialState()) => events.reduce(evolve, state);

export const decider = { initialState, decide, evolve };
