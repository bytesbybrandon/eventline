// Decider over the archline document: decide(state, command) -> Result<events>, evolve(state, event) -> state.
// Pure: ids and timestamps arrive inside the command.
//
// Version 6: the .arch text (`arch`) is the source of truth for style, groupings and fixed instance counts. `mode`,
// `persistence`, `topology`, `groupings` and `scaling` are what that text decides, recomputed whenever it changes
// (and by the codec on load), so readers can keep using them; they are never saved. UI choices are written into the text as line edits.
import { fail } from './result.js';
import { parseArch, DEFAULT_ARCH } from './arch/index.js';
import { setStyle, addGrouping, removeGrouping, setScale, removeScale, clearDeployment } from './arch/edit.js';
import { GROUP_LABEL_MAX } from './arch/groupings.js';
import { servicesOf } from './commands/services.js';
import { decideRecordRequirement } from './commands/record-requirement.js';
import { decideImportDraft, DRAFT_IMPORTED } from './commands/import-draft.js';
import { decideUpdateModel, MODEL_UPDATED } from './commands/update-model.js';
import { decideChangeStyle, STYLE_CHANGED } from './commands/change-style.js';
import { decideChangePersistence, PERSISTENCE_CHANGED } from './commands/change-persistence.js';
import { decideChangeTopology, TOPOLOGY_CHANGED } from './commands/change-topology.js';
import { decideGroupServices, SERVICES_GROUPED } from './commands/group-services.js';
import { decideUngroupServices, SERVICES_UNGROUPED } from './commands/ungroup-services.js';
import { decideScaleService, SERVICE_SCALED } from './commands/scale-service.js';
import { decideResetServiceScale, SERVICE_SCALE_RESET } from './commands/reset-service-scale.js';
import { decideEditArch, ARCH_EDITED } from './commands/edit-arch.js';

export { GROUP_LABEL_MAX };
export { DRAFT_IMPORTED, STYLE_CHANGED, PERSISTENCE_CHANGED, TOPOLOGY_CHANGED, MODEL_UPDATED, SERVICES_GROUPED, SERVICES_UNGROUPED, SERVICE_SCALED, SERVICE_SCALE_RESET, ARCH_EDITED };

export const DOC_VERSION = 6;

// The state with new .arch text and the fields it decides.
/**
 * Sets the .arch text and the fields it decides; a caller that already parsed the text passes the parse to skip a second one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): at most one parse
 * - Cyclomatic Complexity (CC): 2 counted by hand (the default parameter counts as a branch); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two; threshold <= 10
 * - Caching: none
 */
export const withArch = (state, text, parsed = parseArch(text)) => ({ ...state, arch: text, archOverlay: parsed.overlay, ...parsed.fields });

export function initialState() {
  return withArch({ version: DOC_VERSION, draft: null, requirements: [], positions: {} }, DEFAULT_ARCH);
}

const serviceName = (state, key) => servicesOf(state).find((s) => s.key === key)?.label ?? key.replace(/^el:microservice:/, '');
// A scale target as the text names it: a unit by its name, otherwise the service.
const targetName = (state, key) => state.groupings.find((gr) => `og:${gr.id}` === key)?.label ?? serviceName(state, key);
const styleOf = (state) => ({ mode: state.mode, persistence: state.persistence, topology: state.topology });

// Each command decides in its own slice under ./commands/ (spec 008). A Map never coerces its key and has no
// inherited entries, so only the eleven command types below find a decision.
const DECISIONS = new Map([
  ['RecordRequirement', decideRecordRequirement],
  ['ImportDraft', decideImportDraft],
  ['UpdateModel', decideUpdateModel],
  ['ChangeStyle', decideChangeStyle],
  ['ChangePersistence', decideChangePersistence],
  ['ChangeTopology', decideChangeTopology],
  ['GroupServices', decideGroupServices],
  ['UngroupServices', decideUngroupServices],
  ['ScaleService', decideScaleService],
  ['ResetServiceScale', decideResetServiceScale],
  ['EditArch', decideEditArch],
]);

/**
 * Decides the events one command records, or the business rejection it gets, by dispatching to the command's slice.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) for the Map lookup, plus the cost of the command's decision (see its slice)
 * - Cyclomatic Complexity (CC): 2 measured by `npm run measure` (30 before spec 008); target <= 8
 * - Branch Coverage: 100% measured by `npm run measure`; target >= 90%
 * - CRAP Score: 2.0 measured from those two (30.0 before spec 008); threshold <= 10
 * - Caching: none
 */
export function decide(state, command) {
  const meta = { id: command.id, at: command.at };
  const decision = DECISIONS.get(command.type);
  if (!decision) return fail('command-unknown', `unknown command: ${command.type}`, { type: command.type });
  return decision(state, command, meta);
}

export function evolve(state, event) {
  switch (event.name) {
    case DRAFT_IMPORTED: return { ...withArch(state, clearDeployment(state.arch, state.archOverlay)), draft: { source: event.source, ...event.draft }, requirements: [], positions: {} };
    // Groupings and instance counts naming services the new model no longer has stay in the text; nothing uses them.
    case MODEL_UPDATED: return { ...state, draft: { source: event.source, ...event.draft } };
    case STYLE_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), mode: event.mode }, state.archOverlay));
    case PERSISTENCE_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), persistence: event.persistence }, state.archOverlay));
    case TOPOLOGY_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), topology: event.topology }, state.archOverlay));
    case SERVICES_GROUPED: return withArch(state, addGrouping(state.arch, { label: event.label, share: event.share, names: event.services.map((k) => serviceName(state, k)) }));
    case SERVICES_UNGROUPED: return withArch(state, removeGrouping(state.arch, event.groupId, state.archOverlay));
    case SERVICE_SCALED: return withArch(state, setScale(state.arch, event.service, targetName(state, event.service), event.instances, state.archOverlay));
    case SERVICE_SCALE_RESET: return withArch(state, removeScale(state.arch, event.service, state.archOverlay));
    case ARCH_EDITED: return withArch(state, event.text);
    default: return { ...state, requirements: [...state.requirements, { id: event.id, name: event.name, params: event.params, at: event.at }] };
  }
}

export const replay = (events, state = initialState()) => events.reduce(evolve, state);

export const decider = { initialState, decide, evolve };
