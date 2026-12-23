// Typed outcomes. Business rejections are values, never exceptions; ServiceError and UnexpectedError are values too.
/**
 * A success holding its value.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (src/domain; runs inside the edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 counted by hand (ESLint complexity rules); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 1.0 from those two; threshold <= 10
 * - Caching: none
 */
export const ok = (value) => ({ ok: true, value });
/**
 * A BusinessError: the user's input or command was refused.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (src/domain; runs inside the edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 2 counted by hand (ESLint complexity rules); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 2.0 from those two; threshold <= 10
 * - Caching: none
 */
export const fail = (code, message, details = {}) => ({ ok: false, error: { kind: 'BusinessError', code, message, details } });
/**
 * A ServiceError: a port or adapter failed. retryable is information only; nothing in archline retries.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (src/domain; runs inside the edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 3.0 from those two; threshold <= 10
 * - Caching: none
 */
export const serviceError = (code, message, { service, operation, retryable = false, cause } = {}) => ({ ok: false, error: { kind: 'ServiceError', code, message, service, operation, retryable, cause, details: {} } });
/**
 * An UnexpectedError: a throw no adapter expected, treated as a bug, so the caller fails closed.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (src/domain; runs inside the edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 8
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 90%
 * - CRAP Score: 3.0 from those two; threshold <= 10
 * - Caching: none
 */
export const unexpectedError = (cause) => ({ ok: false, error: { kind: 'UnexpectedError', code: 'unexpected', message: `archline hit an unexpected error: ${cause?.message ?? String(cause)}`, cause, details: {} } });
