// Clock port contract (spec 007): every clock adapter and double passes the safety layer; the capability layer is opt-in.
import test from 'node:test';
import assert from 'node:assert/strict';

export function clockContract(name, make, { fixedAt } = {}) {
  test(`clock contract, ${name}: now() returns a normalized ISO 8601 UTC string, synchronously, every call`, () => {
    const clock = make();
    for (let i = 0; i < 50; i++) {
      const s = clock.now();
      assert.equal(typeof s, 'string');
      assert.equal(new Date(s).toISOString(), s);
    }
  });
  if (fixedAt !== undefined) {
    test(`clock contract, ${name}: a fixed clock returns the time it was given`, () => {
      assert.equal(make().now(), fixedAt);
    });
  }
}
