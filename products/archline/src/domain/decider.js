// Decider over the archline document: decide(state, command) -> Result<events>, evolve(state, event) -> state.
// Pure: ids and timestamps arrive inside the command.
//
// Version 6: the .arch text (`arch`) is the source of truth for style, groupings and fixed instance counts. `mode`,
// `persistence`, `topology`, `groupings` and `scaling` are what that text decides, recomputed whenever it changes
// (and by the codec on load), so readers can keep using them; they are never saved. UI choices are written into the text as line edits.
import { ok, fail } from './result.js';
import { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES } from './style.js';
import { REQUIREMENTS } from './requirements.js';
import { parseArch, DEFAULT_ARCH } from './arch/index.js';
import { setStyle, addGrouping, removeGrouping, setScale, removeScale, clearDeployment } from './arch/edit.js';
import { GROUP_LABEL_MAX, slug } from './arch/groupings.js';

export { GROUP_LABEL_MAX };

export const DOC_VERSION = 6;
export const DRAFT_IMPORTED = 'architecture-draft-imported';
export const STYLE_CHANGED = 'architecture-style-changed';
export const PERSISTENCE_CHANGED = 'architecture-persistence-changed';
export const TOPOLOGY_CHANGED = 'architecture-topology-changed';
export const MODEL_UPDATED = 'architecture-model-updated';
export const SERVICES_GROUPED = 'architecture-services-grouped';
export const SERVICES_UNGROUPED = 'architecture-services-ungrouped';
export const SERVICE_SCALED = 'architecture-service-scaled';
export const SERVICE_SCALE_RESET = 'architecture-service-scale-reset';
export const ARCH_EDITED = 'architecture-text-edited';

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
export const withArch = (state, text, parsed = parseArch(text)) => ({ ...state, arch: text, ...parsed.fields });

export function initialState() {
  return withArch({ version: DOC_VERSION, draft: null, requirements: [], positions: {} }, DEFAULT_ARCH);
}

const servicesOf = (state) => state.draft?.services || [];
const serviceName = (state, key) => servicesOf(state).find((s) => s.key === key)?.label ?? key.replace(/^el:microservice:/, '');
// A scale target as the text names it: a unit by its name, otherwise the service.
const targetName = (state, key) => state.groupings.find((gr) => `og:${gr.id}` === key)?.label ?? serviceName(state, key);
const styleOf = (state) => ({ mode: state.mode, persistence: state.persistence, topology: state.topology });

// A fixed instance count is a deployment choice like a grouping. It is keyed by the service as drawn: a draft service
// key, or `og:<grouping id>` for services deployed together.
function decideScale(state, command, meta) {
  const known = new Set([
    ...servicesOf(state).map((s) => s.key),
    ...state.groupings.filter((gr) => gr.share === 'deployment').map((gr) => `og:${gr.id}`),
  ]);
  if (!known.has(command.service)) return fail('service-unknown', `the imported model has no service ${command.service}`, { service: command.service });
  const n = command.instances;
  if (!Number.isInteger(n) || n < 1 || n > MAX_INSTANCES) return fail('instances-invalid', `instances must be a whole number from 1 to ${MAX_INSTANCES}`, { instances: n });
  if (state.scaling[command.service] === n) return ok([]);
  return ok([{ ...meta, name: SERVICE_SCALED, service: command.service, instances: n }]);
}

// A grouping is a deployment choice made in archline, not a fact of the eventline model: services (by draft service
// key) that share one store, or that are deployed together as one service. Its id comes from its name.
function decideGroup(state, command, meta) {
  const known = new Set(servicesOf(state).map((s) => s.key));
  const services = Array.isArray(command.services) ? [...new Set(command.services)] : [];
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  if (!SHARES.includes(command.share)) return fail('share-unknown', `unknown share: ${command.share}`, { share: command.share });
  if (!label || label.length > GROUP_LABEL_MAX || !slug(label)) return fail('grouping-label-invalid', `a grouping needs a name of 1 to ${GROUP_LABEL_MAX} characters, with at least one letter or digit`, { label: command.label });
  if (state.groupings.some((gr) => gr.id === slug(label))) return fail('grouping-label-taken', `a grouping named ${label} already exists`, { label });
  if (services.length < 2) return fail('grouping-too-small', 'a grouping needs at least two services', { services });
  const unknown = services.find((k) => !known.has(k));
  if (unknown) return fail('service-unknown', `the imported model has no service ${unknown}`, { service: unknown });
  const taken = services.find((k) => state.groupings.some((gr) => gr.services.includes(k)));
  if (taken) return fail('service-already-grouped', `service ${taken} is already in a grouping; ungroup it first`, { service: taken });
  return ok([{ ...meta, name: SERVICES_GROUPED, groupId: slug(label), label, services, share: command.share }]);
}

// Text typed by the user: refused while it has an error, so the document never holds text it can't read.
function decideEdit(state, command, meta) {
  if (typeof command.text !== 'string') return fail('arch-invalid', 'the architecture text must be a string');
  if (command.text === state.arch) return ok([]);
  const parsed = parseArch(command.text, { services: servicesOf(state) });
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('arch-invalid', first.source.line ? `line ${first.source.line}: ${first.message}` : first.message, { diagnostics: parsed.diagnostics });
  return ok([{ ...meta, name: ARCH_EDITED, text: command.text }]);
}

/**
 * Decides the events one command records, or the business rejection it gets.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1) for a requirement, which is looked up as an own key of REQUIREMENTS; O(S + G) for grouping and scaling, with S, G = services and groupings
 * - Cyclomatic Complexity (CC): 30 counted by hand (ESLint 9 complexity rules: 11 cases, 9 ifs, 6 ternaries, 4 optional chains, 1 &&, 1 ||, plus 1; unchanged by #241); over the target of 8, at the ceiling of 30
 * - Branch Coverage: 100% (34 of 34 V8 branches) from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 30.0 from those two; over the threshold of 10, at the ceiling of 30
 * - Caching: none
 */
export function decide(state, command) {
  const meta = { id: command.id, at: command.at };
  switch (command.type) {
    case 'RecordRequirement': {
      if (!Object.hasOwn(REQUIREMENTS, command.name)) return fail('requirement-unknown', `unknown requirement event: ${command.name}`, { name: command.name });
      const params = REQUIREMENTS[command.name].params(command.params || {});
      return params.ok ? ok([{ ...meta, name: command.name, params: params.value }]) : params;
    }
    case 'ImportDraft':
      return ok([{ ...meta, name: DRAFT_IMPORTED, source: command.source, draft: command.draft }]);
    case 'UpdateModel':
      // A new version of the imported model: swaps the draft, keeps requirements, positions and the .arch text.
      if (!state.draft) return fail('model-missing', 'there is no imported model to update; import one first');
      if (command.source?.name === state.draft.source?.name && command.source?.text === state.draft.source?.text) return ok([]);
      return ok([{ ...meta, name: MODEL_UPDATED, source: command.source, draft: command.draft }]);
    case 'ChangeStyle':
      if (!MODES.includes(command.mode)) return fail('mode-unknown', `unknown mode: ${command.mode}`, { mode: command.mode });
      return ok(state.mode === command.mode ? [] : [{ ...meta, name: STYLE_CHANGED, mode: command.mode }]);
    case 'ChangePersistence':
      if (!PERSISTENCES.includes(command.persistence)) return fail('persistence-unknown', `unknown persistence: ${command.persistence}`, { persistence: command.persistence });
      return ok(state.persistence === command.persistence ? [] : [{ ...meta, name: PERSISTENCE_CHANGED, persistence: command.persistence }]);
    case 'ChangeTopology':
      if (!TOPOLOGIES.includes(command.topology)) return fail('topology-unknown', `unknown topology: ${command.topology}`, { topology: command.topology });
      return ok(state.topology === command.topology ? [] : [{ ...meta, name: TOPOLOGY_CHANGED, topology: command.topology }]);
    case 'GroupServices':
      return decideGroup(state, command, meta);
    case 'UngroupServices':
      if (!state.groupings.some((gr) => gr.id === command.groupId)) return fail('grouping-unknown', `no grouping ${command.groupId}`, { groupId: command.groupId });
      return ok([{ ...meta, name: SERVICES_UNGROUPED, groupId: command.groupId }]);
    case 'ScaleService':
      return decideScale(state, command, meta);
    case 'ResetServiceScale':
      // Back to following traffic; nothing to do when the service has no fixed count.
      return ok(state.scaling[command.service] === undefined ? [] : [{ ...meta, name: SERVICE_SCALE_RESET, service: command.service }]);
    case 'EditArch':
      return decideEdit(state, command, meta);
    default:
      return fail('command-unknown', `unknown command: ${command.type}`, { type: command.type });
  }
}

export function evolve(state, event) {
  switch (event.name) {
    case DRAFT_IMPORTED: return { ...withArch(state, clearDeployment(state.arch)), draft: { source: event.source, ...event.draft }, requirements: [], positions: {} };
    // Groupings and instance counts naming services the new model no longer has stay in the text; nothing uses them.
    case MODEL_UPDATED: return { ...state, draft: { source: event.source, ...event.draft } };
    case STYLE_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), mode: event.mode }));
    case PERSISTENCE_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), persistence: event.persistence }));
    case TOPOLOGY_CHANGED: return withArch(state, setStyle(state.arch, { ...styleOf(state), topology: event.topology }));
    case SERVICES_GROUPED: return withArch(state, addGrouping(state.arch, { label: event.label, share: event.share, names: event.services.map((k) => serviceName(state, k)) }));
    case SERVICES_UNGROUPED: return withArch(state, removeGrouping(state.arch, event.groupId));
    case SERVICE_SCALED: return withArch(state, setScale(state.arch, event.service, targetName(state, event.service), event.instances));
    case SERVICE_SCALE_RESET: return withArch(state, removeScale(state.arch, event.service));
    case ARCH_EDITED: return withArch(state, event.text);
    default: return { ...state, requirements: [...state.requirements, { id: event.id, name: event.name, params: event.params, at: event.at }] };
  }
}

export const replay = (events, state = initialState()) => events.reduce(evolve, state);

export const decider = { initialState, decide, evolve };
