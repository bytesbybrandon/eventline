'use strict';

/* Small definitions for the kernel's tests. */
const rule = (id, extra = {}) => ({ id, tier: 'extension', severity: 'info', category: 'c', title: 't', why: 'w', fix: 'f', check: () => [], ...extra });
const ext = (namespace, extra = {}) => ({ namespace, version: '1.0.0', ...extra });
const messages = (fn) => {
  try {
    fn();
  } catch (e) {
    if (e.name !== 'KernelError') throw e;
    return e.findings.map((f) => f.message);
  }
  throw new Error('expected a KernelError');
};
module.exports = { rule, ext, messages };
