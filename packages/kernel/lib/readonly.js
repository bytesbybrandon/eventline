'use strict';

/* A read-only view of a host's object: writes throw, reads wrap nested values. The host's own object is never frozen.
 * Map and Set methods need their own receiver, so they are bound to the target, with mutators refused and read values wrapped.
 */
const cache = new WeakMap();

const refuse = () => {
  throw new TypeError('The model and overlays are read only');
};
const MUTATORS = new Set(['set', 'add', 'delete', 'clear']);
const COLLECTION = /^\[object (Map|Set)\]$/;

function* wrapped(iterator) {
  for (const x of iterator) yield readonly(x);
}

/* A Map or Set member: mutators throw; reads and iteration go to the target and come back read only. */
function collection(target, key) {
  if (key === 'size') return target.size;
  const value = target[key];
  if (typeof value !== 'function') return readonly(value);
  if (MUTATORS.has(key)) return refuse;
  if (key === 'forEach') return (fn, self) => target.forEach((v, k) => fn.call(self, readonly(v), readonly(k), readonly(target)));
  return (...args) => {
    const out = value.apply(target, args);
    return out && typeof out.next === 'function' ? wrapped(out) : readonly(out);
  };
}

const TRAPS = {
  get(target, key, receiver) {
    // By tag, not instanceof: a Map from another realm (the conformance sandbox) is still a Map.
    if (COLLECTION.test(Object.prototype.toString.call(target))) return collection(target, key);
    const value = Reflect.get(target, key, receiver);
    if (value === null || typeof value !== 'object') return value;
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
  if (value === null || typeof value !== 'object') return value;
  let p = cache.get(value);
  if (!p) cache.set(value, (p = new Proxy(value, TRAPS)));
  return p;
}

module.exports = { readonly };
