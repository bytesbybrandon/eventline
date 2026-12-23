// Document store port contract (spec 007, Load and save results).
// A target gives make() => { store, key(n), writeRaw(key, text) }, failing: [{ label, make() => { store, key } }] whose backend throws on read and write,
// and optionally full() => { store, key } whose backend throws QuotaExceededError on write.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createArchline } from '../../src/features/archline.js';
import { importEventlineDsl } from '../../src/adapters/eventline.js';
import { encodeDocument, decodeDocument } from '../../src/adapters/document-codec.js';
import { parse, dsl } from '../support/scenarios.js';

let n = 0;
const app = createArchline({ clock: { now: () => '2026-12-22T00:00:00.000Z' }, ids: { next: () => `c${++n}` } });
const must = (r) => { assert(r.ok, r.error?.message); return r.value; };
const baseline = () => app.initialState();
const imported = () => {
  const draft = must(importEventlineDsl(dsl('twitter-pure.dsl'), { parse, name: 'twitter' }));
  const doc = must(app.importDraft(app.initialState(), draft));
  return must(app.recordRequirement(doc, { name: 'architecture-users-grown', params: { from_rps: 20, to_rps: 800 } }));
};
const same = (a, b) => assert.equal(encodeDocument(a), encodeDocument(b));
const storageFailure = (r, code, operation) => {
  assert.equal(r.ok, false);
  assert.equal(r.error.kind, 'ServiceError');
  assert.equal(r.error.code, code);
  assert.equal(r.error.operation, operation);
  assert.equal(typeof r.error.service, 'string');
  assert.equal(r.error.retryable, false);
  assert.match(r.error.message, new RegExp(`^cannot ${operation} `));
};

export function documentStoreContract(name, { make, failing, full }) {
  const t = (title, fn) => test(`document store contract, ${name}: ${title}`, fn);

  t('a key never saved loads as ok(null)', () => {
    const { store, key } = make();
    assert.deepEqual(store.load(key(1)), { ok: true, value: null });
  });

  t('a saved baseline and a saved imported model with requirements load back with the same encoding', () => {
    for (const doc of [baseline(), imported()]) {
      const { store, key } = make();
      assert.equal(store.save(key(1), doc).ok, true);
      same(must(store.load(key(1))), doc);
    }
  });

  t('the second save under a key wins, and two keys keep their own documents', () => {
    const { store, key } = make();
    const a = baseline();
    const b = imported();
    must(store.save(key(1), a));
    must(store.save(key(1), b));
    same(must(store.load(key(1))), b);
    must(store.save(key(2), a));
    same(must(store.load(key(1))), b);
    same(must(store.load(key(2))), a);
  });

  t('text that is not a valid document loads as the codec rejection', () => {
    const { store, key, writeRaw } = make();
    const texts = ['not json', '[]', JSON.stringify({ ...JSON.parse(encodeDocument(baseline())), version: 4 }), JSON.stringify({ ...JSON.parse(encodeDocument(baseline())), extra: 1 })];
    texts.forEach((text, i) => {
      writeRaw(key(i + 1), text);
      const r = store.load(key(i + 1));
      assert.equal(r.ok, false);
      assert.equal(r.error.kind, 'BusinessError');
      assert.equal(r.error.code, decodeDocument(text).error.code);
    });
  });

  for (const f of failing) {
    t(`${f.label}: load and save return storage-unavailable and do not throw`, () => {
      const { store, key } = f.make();
      storageFailure(store.load(key(1)), 'storage-unavailable', 'load');
      storageFailure(store.save(key(1), baseline()), 'storage-unavailable', 'save');
    });
  }

  if (full) {
    t('a write over the quota returns storage-full', () => {
      const { store, key } = full();
      storageFailure(store.save(key(1), baseline()), 'storage-full', 'save');
    });
  }
}
