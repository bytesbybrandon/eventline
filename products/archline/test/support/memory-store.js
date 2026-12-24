// The document store double (spec 007, FR-005): the shared store over a Map, so it goes through the real codec path.
import { documentStore } from '../../src/adapters/document-store.js';
import { parse } from './archline.js';

// In memory only: lost when the process ends, one map per instance, no caller scope. readError or writeError makes that side throw.
export function inMemoryDocumentStore({ readError, writeError } = {}) {
  const texts = new Map();
  const store = documentStore({
    service: 'memory',
    read(key) { if (readError) throw readError; return texts.has(key) ? texts.get(key) : null; },
    write(key, text) { if (writeError) throw writeError; texts.set(key, text); },
    parse,
  });
  return { store, writeRaw: (key, text) => texts.set(key, text) };
}
