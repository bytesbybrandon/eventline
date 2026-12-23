import test from 'node:test';
import assert from 'node:assert/strict';
import { createArchline, movePosition, clearPositions } from '../src/features/archline.js';

const ports = () => { let n = 0; return { clock: { now: () => '2026-01-01T00:00:00.000Z' }, ids: { next: () => `id-${++n}` } }; };

test('handler stamps commands from the clock and id ports', () => {
  const app = createArchline(ports());
  const r = app.recordRequirement(app.initialState(), { name: 'architecture-users-grown', params: { from_rps: 1, to_rps: 2 } });
  assert.deepEqual(r.value.requirements[0], { id: 'id-1', at: '2026-01-01T00:00:00.000Z', name: 'architecture-users-grown', params: { from_rps: 1, to_rps: 2 } });
});

test('handler uses the injected decider and returns its rejection unchanged', () => {
  const rejection = { ok: false, error: { kind: 'BusinessError', code: 'x', message: 'no', details: {} } };
  const decider = { initialState: () => ({}), decide: () => rejection, evolve: () => assert.fail('evolve must not run') };
  const app = createArchline({ ...ports(), decider });
  assert.equal(app.changeStyle({}, 'eda'), rejection);
});

test('positions are viewer preferences outside the decider', () => {
  const s = movePosition({ positions: {} }, 'b:client', { x: 1, y: 2 });
  assert.deepEqual(s.positions, { 'b:client': { x: 1, y: 2 } });
  assert.deepEqual(clearPositions(s).positions, {});
});
