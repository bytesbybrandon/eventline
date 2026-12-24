// Document store port (spec 007): load and save documents as results. Backends are injected, so this file imports no Node or browser module.
import { ok, serviceError } from '../domain/result.js';
import { encodeDocument, decodeDocument } from './document-codec.js';

// Any backend throw is a ServiceError: storage-full over the quota, storage-unavailable otherwise.
const failure = (service, operation, key, e) => serviceError(e?.name === 'QuotaExceededError' ? 'storage-full' : 'storage-unavailable', `cannot ${operation} ${key}: ${e?.message ?? String(e)}`, { service, operation, cause: e });

/**
 * A document store over a text backend: read(key) gives text or null, write(key, text) stores it; save encodes and load decodes with the eventline parser passed in (spec 009 B10), so every store round-trips the saved format.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open or save a document < 300 ms)
 * - Complexity: O(document size): one encode or one decode
 * - Cyclomatic Complexity (CC): 1 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 1.0 from those two; threshold <= 15
 * - Largest nested function: `load` CC 3, branch cov 100%, CRAP 3.0 (the module-level `failure` helper it calls: CC 5, branch cov 100%, CRAP 5.0)
 * - Caching: none
 */
export function documentStore({ service, read, write, parse }) {
  return {
    load(key) {
      let text;
      try { text = read(key); } catch (e) { return failure(service, 'load', key, e); }
      return text === null ? ok(null) : decodeDocument(text, { parse });
    },
    save(key, doc) {
      const text = encodeDocument(doc);
      try { write(key, text); } catch (e) { return failure(service, 'save', key, e); }
      return ok(null);
    },
  };
}

/**
 * The site's store over a Storage-shaped object; getStorage runs on every operation, so a browser that throws on reading localStorage gives a storage failure, not a startup crash.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open or save a document < 300 ms)
 * - Complexity: O(document size), as documentStore
 * - Cyclomatic Complexity (CC): 1 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 1.0 from those two; threshold <= 15
 * - Largest nested function: `read` and `write` CC 1, branch cov 100%, CRAP 1.0
 * - Caching: none
 */
export const webDocumentStore = (getStorage, { parse } = {}) => documentStore({ service: 'storage', read: (key) => getStorage().getItem(key), write: (key, text) => getStorage().setItem(key, text), parse });

/**
 * The CLI's store over the file functions of node:fs; a missing file reads as nothing saved.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open or save a document < 300 ms)
 * - Complexity: O(document size), as documentStore
 * - Cyclomatic Complexity (CC): 1 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 1.0 from those two; threshold <= 15
 * - Largest nested function: `read` CC 4, branch cov 100%, CRAP 4.0
 * - Caching: none
 */
export function fileDocumentStore({ readFileSync, writeFileSync }, { parse } = {}) {
  const read = (file) => {
    try { return readFileSync(file, 'utf8'); } catch (e) { if (e?.code === 'ENOENT') return null; throw e; }
  };
  return documentStore({ service: 'file-system', read, write: (file, text) => writeFileSync(file, text), parse });
}
