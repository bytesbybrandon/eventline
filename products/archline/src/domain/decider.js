// Decider over the archline document: decide(state, command) -> Result<events>, evolve(state, event) -> state.
// Pure: ids and timestamps arrive inside the command.
//
// Version 6: the .arch text (`arch`) is the source of truth for style, groupings and fixed instance counts. `mode`,
// `persistence`, `topology`, `groupings` and `scaling` are what that text decides, recomputed whenever it changes
// (and by the codec on load), so readers can keep using them; they are never saved. UI choices are written into the text as line edits.
// `archOverlay` is the parse of that text, also never saved, so a line edit finds its lines without a second parse (#251).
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
 * Sets the .arch text, the fields it decides and its overlay; a caller that already parsed the text passes the parse to skip a second one.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text): at most one parse, whose overlay the edit helpers reuse for the next change (#251)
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

/**
 * What each event does to the state, one function per event (#251).
 *
 * # Performance & Risk Budget, for each evolution below
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(arch text) with one parse for an event that changes the text; O(R) to record a requirement, R = requirements
 * - Cyclomatic Complexity (CC): 1 each counted by hand, `restyle` and the function it returns included; target <= 8
 * - Branch Coverage: 100% each from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 1.0 each from those two; threshold <= 10
 * - Caching: none
 */
const restyle = (axis) => (state, event) => withArch(state, setStyle(state.arch, { ...styleOf(state), [axis]: event[axis] }, state.archOverlay));
const draftImported = (state, event) => ({ ...withArch(state, clearDeployment(state.arch, state.archOverlay)), draft: { source: event.source, ...event.draft }, requirements: [], positions: {} });
// Groupings and instance counts naming services the new model no longer has stay in the text; nothing uses them.
const modelUpdated = (state, event) => ({ ...state, draft: { source: event.source, ...event.draft } });
const servicesGrouped = (state, event) => withArch(state, addGrouping(state.arch, { label: event.label, share: event.share, names: event.services.map((k) => serviceName(state, k)) }));
const servicesUngrouped = (state, event) => withArch(state, removeGrouping(state.arch, event.groupId, state.archOverlay));
const serviceScaled = (state, event) => withArch(state, setScale(state.arch, event.service, targetName(state, event.service), event.instances, state.archOverlay));
const serviceScaleReset = (state, event) => withArch(state, removeScale(state.arch, event.service, state.archOverlay));
const archEdited = (state, event) => withArch(state, event.text);
const requirementRecorded = (state, event) => ({ ...state, requirements: [...state.requirements, { id: event.id, name: event.name, params: event.params, at: event.at }] });

// A Map never coerces its key and has no inherited entries, so any other event name, inherited or coerced ones
// included, is recorded as a requirement, as with the switch before #251.
const EVOLUTIONS = new Map([
  [DRAFT_IMPORTED, draftImported],
  [MODEL_UPDATED, modelUpdated],
  [STYLE_CHANGED, restyle('mode')],
  [PERSISTENCE_CHANGED, restyle('persistence')],
  [TOPOLOGY_CHANGED, restyle('topology')],
  [SERVICES_GROUPED, servicesGrouped],
  [SERVICES_UNGROUPED, servicesUngrouped],
  [SERVICE_SCALED, serviceScaled],
  [SERVICE_SCALE_RESET, serviceScaleReset],
  [ARCH_EDITED, archEdited],
]);

/**
 * Folds one event into the state by dispatching to its evolution; any other event is a recorded requirement.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) for the Map lookup, plus the evolution's cost: one .arch parse for an event that changes the text
 * - Cyclomatic Complexity (CC): 2 counted by hand (`??` counts as a branch; 11 before #251); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two (11.0 before #251); threshold <= 10
 * - Caching: none
 */
export function evolve(state, event) {
  return (EVOLUTIONS.get(event.name) ?? requirementRecorded)(state, event);
}

export const replay = (events, state = initialState()) => events.reduce(evolve, state);

export const decider = { initialState, decide, evolve };
