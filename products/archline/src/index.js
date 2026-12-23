// Public entry for the CLI and the browser app.
export { createArchline, movePosition, clearPositions } from './features/archline.js';
export { initialState, decide, evolve, replay, DOC_VERSION } from './domain/decider.js';
export { project, metrics } from './domain/projection.js';
export { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES } from './domain/graph.js';
export { importEventlineDsl, translateEventlineModel } from './adapters/eventline.js';
export { systemClock, uuidv7Ids } from './adapters/ports.js';
export { documentStore, webDocumentStore, fileDocumentStore } from './adapters/document-store.js';
export { encodeDocument, encodeShare, decodeShare, decodeDocument } from './adapters/document-codec.js';
export { parseArch, archReferences, DEFAULT_ARCH } from './domain/arch/index.js';
export { RULES } from './domain/arch/rules.js';
export { serviceError, unexpectedError } from './domain/result.js';
export { STORE_KINDS, CACHE_ENGINES, MAX_REPLICAS, RELAYS, readModelsOf } from './domain/data.js';
export { CONSISTENCIES, DEFAULT_LOAD, INSTANCE_RPS, GATEWAY_CAPACITY, READ_NODE_RPS, CDN_HIT } from './domain/load.js';
export { MAX_ZONES } from './domain/availability.js';
export { TENANCIES } from './domain/tenancy.js';
export { FALLBACKS, MAX_ATTEMPTS, failureOf } from './domain/failure.js';
export { WORKFLOW_STYLES } from './domain/flow.js';
