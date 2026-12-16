// Decider over the archline document: decide(state, command) -> Result<events>, evolve(state, event) -> state.
// Pure: ids and timestamps arrive inside the command.
import { ok, fail } from './result.js';
import { MODES } from './graph.js';
import { REQUIREMENTS } from './requirements.js';

export const DOC_VERSION = 2;
export const DRAFT_IMPORTED = 'architecture-draft-imported';
export const STYLE_CHANGED = 'architecture-style-changed';

export function initialState() {
  return { version: DOC_VERSION, mode: 'eda', draft: null, requirements: [], positions: {} };
}

export function decide(state, command) {
  const meta = { id: command.id, at: command.at };
  switch (command.type) {
    case 'RecordRequirement': {
      const req = REQUIREMENTS[command.name];
      if (!req) return fail('requirement-unknown', `unknown requirement event: ${command.name}`, { name: command.name });
      const params = req.params(command.params || {});
      return params.ok ? ok([{ ...meta, name: command.name, params: params.value }]) : params;
    }
    case 'ImportDraft':
      return ok([{ ...meta, name: DRAFT_IMPORTED, source: command.source, draft: command.draft }]);
    case 'ChangeStyle':
      if (!MODES.includes(command.mode)) return fail('mode-unknown', `unknown mode: ${command.mode}`, { mode: command.mode });
      return ok(state.mode === command.mode ? [] : [{ ...meta, name: STYLE_CHANGED, mode: command.mode }]);
    default:
      return fail('command-unknown', `unknown command: ${command.type}`, { type: command.type });
  }
}

export function evolve(state, event) {
  switch (event.name) {
    case DRAFT_IMPORTED: return { ...state, draft: { source: event.source, ...event.draft }, requirements: [], positions: {} };
    case STYLE_CHANGED: return { ...state, mode: event.mode };
    default: return { ...state, requirements: [...state.requirements, { id: event.id, name: event.name, params: event.params, at: event.at }] };
  }
}

export const replay = (events, state = initialState()) => events.reduce(evolve, state);

export const decider = { initialState, decide, evolve };
