// Public entry for the CLI and the browser app.
export { createArchline, movePosition, clearPositions } from './features/archline.js';
export { initialState, decide, evolve, replay, DOC_VERSION } from './domain/decider.js';
export { project, metrics } from './domain/projection.js';
export { REQUIREMENTS, requirementNames } from './domain/requirements.js';
export { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES } from './domain/graph.js';
export { importEventlineDsl, translateEventlineModel } from './adapters/eventline.js';
export { systemClock, uuidv7Ids } from './adapters/ports.js';
export { documentStore, webDocumentStore, fileDocumentStore } from './adapters/document-store.js';
export { encodeDocument, encodeShare, decodeShare, decodeDocument } from './adapters/document-codec.js';
export { parseArch, DEFAULT_ARCH } from './domain/arch/index.js';
export { serviceError, unexpectedError } from './domain/result.js';
