// Application handlers: stamp commands from the clock and id ports, run the injected decider, fold its events.
import { decider as defaultDecider } from '../domain/decider.js';
import { ok } from '../domain/result.js';

export function createArchline({ clock, ids, decider = defaultDecider }) {
  function handle(state, command) {
    const decided = decider.decide(state, { ...command, id: ids.next(), at: clock.now() });
    return decided.ok ? ok(decided.value.reduce(decider.evolve, state)) : decided;
  }
  return {
    initialState: decider.initialState,
    recordRequirement: (state, { name, params }) => handle(state, { type: 'RecordRequirement', name, params }),
    importDraft: (state, { source, draft }) => handle(state, { type: 'ImportDraft', source, draft }),
    changeStyle: (state, mode) => handle(state, { type: 'ChangeStyle', mode }),
  };
}

// Layout is a viewer preference, not a decision: positions keyed by node id.
export const movePosition = (state, id, xy) => ({ ...state, positions: { ...state.positions, [id]: xy } });
export const clearPositions = (state) => ({ ...state, positions: {} });
