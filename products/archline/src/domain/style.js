// Style vocabulary shared by the graph, the decider and the .arch modules.

// Three independent style axes: how components talk (mode), what the store keeps (persistence),
// and how the backend is split (topology).
export const MODES = ['eda', 'request-response'];
export const PERSISTENCES = ['event-sourced', 'state'];
export const TOPOLOGIES = ['monolith', 'microservices'];

// The default persistence for a mode when none is given (eda pairs with event sourcing).
export const persistenceForMode = (mode) => (mode === 'eda' ? 'event-sourced' : 'state');

// How services can be grouped by a document override: onto one store, or deployed together as a unit (each keeps its store).
export const SHARES = ['store', 'deployment'];

// The most instances a service can be given by hand.
export const MAX_INSTANCES = 20;
