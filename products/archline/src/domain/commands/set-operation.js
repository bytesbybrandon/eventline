// SetOperation: the load and consistency of a command (kind C) or a read model (kind Q).
import { ok, fail } from '../result.js';
import { CONSISTENCIES } from '../load.js';
import { checkLoad, operationNames } from './operations.js';

export const OPERATION_SET = 'architecture-operation-set';

// The load and consistency of a command (kind C) or a read model (kind Q).
export function decideSetOperation(state, command, meta) {
  const { kind } = command;
  const names = operationNames(state, kind);
  if (!names.includes(command.operation)) return fail('operation-unknown', `the imported model has no operation ${command.operation}`, { operation: command.operation });
  const scale = checkLoad(command.scale);
  if (!scale.ok) return scale;
  const consistency = command.consistency ?? null;
  if (consistency && !CONSISTENCIES.includes(consistency)) return fail('consistency-unknown', `unknown consistency: ${consistency}`, { consistency });
  return ok([{ ...meta, name: OPERATION_SET, kind, operation: command.operation, scale: scale.value, consistency }]);
}
