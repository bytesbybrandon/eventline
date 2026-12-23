// ResetServiceScale: a service goes back to following its load; nothing to do when it has no fixed count.
import { ok } from '../result.js';

export const SERVICE_SCALE_RESET = 'architecture-service-scale-reset';

export const decideResetServiceScale = (state, command, meta) => ok(state.scaling[command.service] === undefined ? [] : [{ ...meta, name: SERVICE_SCALE_RESET, service: command.service }]);
