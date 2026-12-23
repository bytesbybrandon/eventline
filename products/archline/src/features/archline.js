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
    updateModel: (state, { source, draft }) => handle(state, { type: 'UpdateModel', source, draft }),
    changeStyle: (state, mode) => handle(state, { type: 'ChangeStyle', mode }),
    changePersistence: (state, persistence) => handle(state, { type: 'ChangePersistence', persistence }),
    changeTopology: (state, topology) => handle(state, { type: 'ChangeTopology', topology }),
    groupServices: (state, { label, services, share }) => handle(state, { type: 'GroupServices', label, services, share }),
    ungroupServices: (state, groupId) => handle(state, { type: 'UngroupServices', groupId }),
    scaleService: (state, { service, instances }) => handle(state, { type: 'ScaleService', service, instances }),
    resetServiceScale: (state, service) => handle(state, { type: 'ResetServiceScale', service }),
    editArch: (state, text) => handle(state, { type: 'EditArch', text }),
  };
}

// Layout is a viewer preference, not a decision: positions keyed by node id.
export const movePosition = (state, id, xy) => ({ ...state, positions: { ...state.positions, [id]: xy } });
export const clearPositions = (state) => ({ ...state, positions: {} });
