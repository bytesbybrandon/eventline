// Spec 006 FR-001: the three error kinds share kind, code, message and details.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as result from '../src/domain/result.js';

test('fail is unchanged: a BusinessError with code, message and details', () => {
  assert.deepEqual(result.fail('c', 'm', { a: 1 }), { ok: false, error: { kind: 'BusinessError', code: 'c', message: 'm', details: { a: 1 } } });
  assert.deepEqual(result.fail('c', 'm').error.details, {});
});

test('FR-001 serviceError carries service, operation, retryable and cause', () => {
  const cause = new Error('EIO');
  assert.deepEqual(result.serviceError('file-unreadable', 'cannot read x: EIO', { service: 'file-system', operation: 'read', cause }), {
    ok: false, error: { kind: 'ServiceError', code: 'file-unreadable', message: 'cannot read x: EIO', service: 'file-system', operation: 'read', retryable: false, cause, details: {} },
  });
  assert.equal(result.serviceError('c', 'm', { service: 's', operation: 'o', retryable: true }).error.retryable, true);
});

test('FR-001 unexpectedError names the cause and fails closed', () => {
  const cause = new TypeError('boom');
  assert.deepEqual(result.unexpectedError(cause), {
    ok: false, error: { kind: 'UnexpectedError', code: 'unexpected', message: 'archline hit an unexpected error: boom', cause, details: {} },
  });
  assert.equal(result.unexpectedError('plain').error.message, 'archline hit an unexpected error: plain');
});

test('FR-002 the entry exports both constructors', async () => {
  const entry = await import('../src/index.js');
  assert.equal(typeof entry.serviceError, 'function');
  assert.equal(typeof entry.unexpectedError, 'function');
});
