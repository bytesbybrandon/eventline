// SetRuntime: what a service, unit or worker runs on.
import { ok, fail } from '../result.js';
import { RUNTIMES, computeKey, defaultRuntime } from '../compute.js';
import { servicesOf } from './services.js';

export const RUNTIME_SET = 'architecture-runtime-set';

// What can be given a runtime, by compute key, with the name the text uses for it.
const runTargets = (state) => new Map([
  ['api', 'API'], ['core', 'Core'],
  ...servicesOf(state).map((s) => [computeKey(s.key), s.label]),
  ...(state.draft?.nodes || []).filter((n) => n.role === 'worker').map((n) => [computeKey(n.key), n.label]),
  ...state.groupings.filter((gr) => gr.share === 'deployment').map((gr) => [`og:${gr.id}`, gr.label]),
]);

export function decideSetRuntime(state, command, meta) {
  const name = runTargets(state).get(command.target);
  if (!name) return fail('run-target-unknown', `there is no service, unit or worker ${command.target}`, { target: command.target });
  if (!RUNTIMES.includes(command.on)) return fail('runtime-unknown', `unknown runtime: ${command.on}`, { on: command.on });
  // Only exceptions are written; choosing what the topology implies removes the line.
  const fallback = defaultRuntime(state.topology);
  if ((state.compute[command.target]?.on ?? fallback) === command.on) return ok([]);
  return ok([{ ...meta, name: RUNTIME_SET, target: command.target, label: name, on: command.on === fallback ? null : command.on }]);
}
