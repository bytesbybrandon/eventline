// Id port contract (spec 007): every id adapter and double passes the safety layer; the capability layer is opt-in.
import test from 'node:test';
import assert from 'node:assert/strict';

export function idsContract(name, make, { uuidv7 = false } = {}) {
  test(`ids contract, ${name}: next() returns 1,000 distinct non-empty strings from one instance`, () => {
    const ids = make();
    const seen = new Set();
    for (let i = 0; i < 1000; i++) {
      const id = ids.next();
      assert.equal(typeof id, 'string');
      assert.notEqual(id, '');
      seen.add(id);
    }
    assert.equal(seen.size, 1000);
  });
  if (uuidv7) {
    test(`ids contract, ${name}: ids are UUIDv7, variant 10 and time ordered`, async () => {
      const ids = make();
      const a = ids.next();
      await new Promise((r) => setTimeout(r, 2));
      const b = ids.next();
      assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      assert(a.slice(0, 13) < b.slice(0, 13));
    });
  }
}
