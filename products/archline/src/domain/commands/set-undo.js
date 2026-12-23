// SetUndo: the command that takes a step back, or none.
import { ok, fail } from '../result.js';
import { commandsOf } from '../load.js';

export const UNDO_SET = 'architecture-undo-set';

// by: the command that takes it back, 'none' for a step that is meant to stand, or null while undecided.
export function decideSetUndo(state, command, meta) {
  const names = commandsOf(state.draft).map((c) => c.name);
  const by = command.by ?? null;
  const unknown = [command.command, ...(by && by !== 'none' ? [by] : [])].find((n) => !names.includes(n));
  if (unknown) return fail('operation-unknown', `the imported model has no command ${unknown}`, { operation: unknown });
  if (by === command.command) return fail('undo-itself', `${by} can't undo itself`);
  return ok([{ ...meta, name: UNDO_SET, command: command.command, by }]);
}
