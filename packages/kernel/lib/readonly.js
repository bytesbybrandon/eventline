'use strict';

/* A read-only view of a host's object: writes throw, reads wrap nested objects. The host's own object is never frozen. */
const cache = new WeakMap();

const refuse = () => {
  throw new TypeError('The model and overlays are read only');
};
const TRAPS = {
  get(target, key, receiver) {
    const value = Reflect.get(target, key, receiver);
    const d = Object.getOwnPropertyDescriptor(target, key);
    // A Proxy must return a frozen property's own value, and that value cannot be reassigned anyway.
    return d && !d.configurable && !d.writable ? value : readonly(value);
  },
  set: refuse,
  defineProperty: refuse,
  deleteProperty: refuse,
  setPrototypeOf: refuse,
};

function readonly(value) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value;
  let p = cache.get(value);
  if (!p) cache.set(value, (p = new Proxy(value, TRAPS)));
  return p;
}

module.exports = { readonly };
