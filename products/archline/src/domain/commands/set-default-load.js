// SetDefaultLoad: the load of operations without one of their own.
import { ok } from '../result.js';
import { checkLoad } from './operations.js';

export const DEFAULT_LOAD_SET = 'architecture-default-load-set';

export function decideSetDefaultLoad(state, command, meta) {
  const scale = checkLoad(command.scale);
  return scale.ok ? ok([{ ...meta, name: DEFAULT_LOAD_SET, scale: scale.value }]) : scale;
}
