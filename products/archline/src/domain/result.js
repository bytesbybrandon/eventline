// Typed outcomes. Business rejections are values, never exceptions; ServiceError and UnexpectedError are values too.
export const ok = (value) => ({ ok: true, value });
export const fail = (code, message, details = {}) => ({ ok: false, error: { kind: 'BusinessError', code, message, details } });
// retryable is information only: nothing in archline retries.
export const serviceError = (code, message, { service, operation, retryable = false, cause } = {}) => ({ ok: false, error: { kind: 'ServiceError', code, message, service, operation, retryable, cause, details: {} } });
export const unexpectedError = (cause) => ({ ok: false, error: { kind: 'UnexpectedError', code: 'unexpected', message: `archline hit an unexpected error: ${cause?.message ?? String(cause)}`, cause, details: {} } });
