// Application handlers: stamp commands from the clock and id ports, run the injected decider, fold its events.
import { decider as defaultDecider } from '../domain/decider.js';
import { record } from '../domain/history.js';
import { ok } from '../domain/result.js';

export function createArchline({ clock, ids, decider = defaultDecider }) {
  function handle(state, command) {
    const decided = decider.decide(state, { ...command, id: ids.next(), at: clock.now() });
    return decided.ok ? ok(decided.value.reduce((s, event) => record(s, decider.evolve(s, event), event), state)) : decided;
  }
  return {
    initialState: decider.initialState,
    importDraft: (state, { source, draft }) => handle(state, { type: 'ImportDraft', source, draft }),
    updateModel: (state, { source, draft }) => handle(state, { type: 'UpdateModel', source, draft }),
    changeStyle: (state, mode) => handle(state, { type: 'ChangeStyle', mode }),
    changePersistence: (state, persistence) => handle(state, { type: 'ChangePersistence', persistence }),
    changeTopology: (state, topology) => handle(state, { type: 'ChangeTopology', topology }),
    groupServices: (state, { label, services, share }) => handle(state, { type: 'GroupServices', label, services, share }),
    ungroupServices: (state, groupId) => handle(state, { type: 'UngroupServices', groupId }),
    scaleService: (state, { service, instances }) => handle(state, { type: 'ScaleService', service, instances }),
    resetServiceScale: (state, service) => handle(state, { type: 'ResetServiceScale', service }),
    setRuntime: (state, { target, on }) => handle(state, { type: 'SetRuntime', target, on }),
    setStore: (state, { storeId, label, readModels, kind, shard, replicas }) => handle(state, { type: 'SetStore', storeId, label, readModels, kind, shard, replicas }),
    removeStore: (state, storeId) => handle(state, { type: 'RemoveStore', storeId }),
    setPrimary: (state, { target, kind, shard, replicas, relay }) => handle(state, { type: 'SetPrimary', target, kind, shard, replicas, relay }),
    setCache: (state, { readModel, engine, ttl }) => handle(state, { type: 'SetCache', readModel, engine, ttl }),
    setDefaultLoad: (state, scale) => handle(state, { type: 'SetDefaultLoad', scale }),
    setTarget: (state, target) => handle(state, { type: 'SetTarget', target }),
    setZones: (state, zones) => handle(state, { type: 'SetZones', zones }),
    setResponseTime: (state, slo) => handle(state, { type: 'SetResponseTime', slo }),
    setOperation: (state, { kind, operation, scale, consistency }) => handle(state, { type: 'SetOperation', kind, operation, scale, consistency }),
    setCdn: (state, { readModel, on, ttl }) => handle(state, { type: 'SetCdn', readModel, on, ttl }),
    setTenancy: (state, { model, field, dedicated }) => handle(state, { type: 'SetTenancy', model, field, dedicated }),
    setFailure: (state, { kind, operation, onFailure, degradesTo, timeout, limit }) => handle(state, { type: 'SetFailure', kind, operation, onFailure, degradesTo, timeout, limit }),
    setDeadLetter: (state, after) => handle(state, { type: 'SetDeadLetter', after }),
    setWorkflow: (state, { workflow, style }) => handle(state, { type: 'SetWorkflow', workflow, style }),
    setUndo: (state, { command, by }) => handle(state, { type: 'SetUndo', command, by }),
    editArch: (state, text) => handle(state, { type: 'EditArch', text }),
  };
}

// Layout is a viewer preference, not a decision: positions keyed by node id.
export const movePosition = (state, id, xy) => ({ ...state, positions: { ...state.positions, [id]: xy } });
export const clearPositions = (state) => ({ ...state, positions: {} });
