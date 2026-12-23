// Typed outcomes. Business rejections are values, never exceptions.
export const ok = (value) => ({ ok: true, value });
export const fail = (code, message, details = {}) => ({ ok: false, error: { kind: 'BusinessError', code, message, details } });
