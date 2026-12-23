import test from 'node:test';
import assert from 'node:assert/strict';
import { createArchline, movePosition, clearPositions } from '../src/features/archline.js';

const ports = () => { let n = 0; return { clock: { now: () => '2026-01-01T00:00:00.000Z' }, ids: { next: () => `id-${++n}` } }; };

test('handler stamps commands from the clock and id ports, and the timeline entry carries them', () => {
  const app = createArchline(ports());
  const r = app.changeStyle(app.initialState(), 'request-response');
  const { id, at, name, summary, lines } = r.value.history[0];
  assert.deepEqual({ id, at, name, summary, lines }, { id: 'id-1', at: '2026-01-01T00:00:00.000Z', name: 'architecture-style-changed', summary: null, lines: { added: ['style request-response event-sourced monolith'], removed: ['style eda event-sourced monolith'] } });
});

test('handler adds no timeline entry for a command that changes nothing', () => {
  const app = createArchline(ports());
  assert.deepEqual(app.changeStyle(app.initialState(), 'eda').value.history, []);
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
