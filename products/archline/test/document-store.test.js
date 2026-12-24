// Spec 007: the document store contract over the web store, the file store and the in-memory double.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { webDocumentStore, fileDocumentStore } from '../src/adapters/document-store.js';
import { inMemoryDocumentStore } from './support/memory-store.js';
import { documentStoreContract } from './contracts/document-store.js';
import { parse } from './support/archline.js';

// A Storage-shaped fake: getItem, setItem, and an error to throw from either.
function fakeStorage({ readError, writeError } = {}) {
  const items = new Map();
  return {
    getItem(k) { if (readError) throw readError; return items.has(k) ? items.get(k) : null; },
    setItem(k, v) { if (writeError) throw writeError; items.set(k, String(v)); },
  };
}
const denied = () => new DOMException('The operation is insecure.', 'SecurityError');
const quota = () => new DOMException('The quota has been exceeded.', 'QuotaExceededError');
const webKey = (n) => `archline.document.${n}`;

documentStoreContract('webDocumentStore', {
  make() { const s = fakeStorage(); return { store: webDocumentStore(() => s, { parse }), key: webKey, writeRaw: (k, t) => s.setItem(k, t) }; },
  failing: [
    { label: 'getItem and setItem throw', make: () => { const s = fakeStorage({ readError: denied(), writeError: denied() }); return { store: webDocumentStore(() => s, { parse }), key: webKey }; } },
    { label: 'reading localStorage itself throws (storage blocked)', make: () => ({ store: webDocumentStore(() => { throw denied(); }, { parse }), key: webKey }) },
  ],
  full: () => { const s = fakeStorage({ writeError: quota() }); return { store: webDocumentStore(() => s, { parse }), key: webKey }; },
});

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'archline-store-'));
documentStoreContract('fileDocumentStore', {
  make() { const dir = tmp(); return { store: fileDocumentStore(fs, { parse }), key: (n) => path.join(dir, `doc-${n}.json`), writeRaw: (k, t) => fs.writeFileSync(k, t) }; },
  failing: [{ label: 'a directory at the path', make: () => { const dir = tmp(); return { store: fileDocumentStore(fs, { parse }), key: () => dir }; } }],
});

documentStoreContract('inMemoryDocumentStore', {
  make() { const { store, writeRaw } = inMemoryDocumentStore(); return { store, key: (n) => `k${n}`, writeRaw }; },
  // A thrown non-Error value is a storage failure too.
  failing: [{ label: 'reads and writes throw a non-Error value', make: () => ({ store: inMemoryDocumentStore({ readError: 'down', writeError: 'down' }).store, key: (n) => `k${n}` }) }],
  full: () => ({ store: inMemoryDocumentStore({ writeError: quota() }).store, key: (n) => `k${n}` }),
});
