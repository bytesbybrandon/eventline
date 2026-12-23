// SetResponseTime: the response time of operations without one of their own.
import { ok, fail } from '../result.js';
import { RESPONSE_TIME_HINT, parseResponseTime } from '../load.js';

export const RESPONSE_TIME_SET = 'architecture-response-time-set';

export function decideSetResponseTime(state, command, meta) {
  const written = String(command.slo ?? '').trim();
  const slo = written ? parseResponseTime(written.startsWith('<') ? written : `<${written}`)?.text : null;
  if (slo === undefined) return fail('response-time-invalid', RESPONSE_TIME_HINT, { slo: command.slo });
  return ok(slo === (state.operations.fallback?.slo?.text ?? null) ? [] : [{ ...meta, name: RESPONSE_TIME_SET, slo }]);
}
