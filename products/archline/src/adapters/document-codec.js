// Boundary for documents coming from storage, share links or files: shape check and version gate, no eval.
// archline is unreleased, so only the current format opens; there is no upgrade path for earlier ones.
import { ok, fail, serviceError, unexpectedError } from '../domain/result.js';
import { importEventlineDsl } from './eventline.js';
import { DOC_VERSION, withArch } from '../domain/decider.js';
import { project } from '../domain/projection.js';
import { HISTORY_LIMIT, isEntry } from '../domain/history.js';
import { parseArch, scopedOf } from '../domain/arch/index.js';

// What a document saves: facts only (constitution II). The model is its eventline source, translated again on opening
// (spec 009 B10, #229). The timeline is a fact: its changes were computed from the views before and after each change, so
// it cannot be derived later. Everything else is derived from the .arch text on load.
const SAVED = ['version', 'arch', 'source', 'positions', 'history'];

export function encodeDocument(doc) {
  const facts = { ...doc, source: doc.draft?.source ?? null };
  return JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, facts[k] ?? null])));
}

/**
 * Opens untrusted document text; every rejection is a result, and a stray throw is an UnexpectedError.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(model + timeline): one parse, one pass over the timeline, one projection
 * - Cyclomatic Complexity (CC): 2 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 2.0 from those two; threshold <= 15
 * - Caching: none
 */
export function decodeDocument(text, { parse } = {}) {
  try { return decode(text, parse); } catch (e) { return unexpectedError(e); }
}

// Each check returns a rejection or undefined; the first rejection wins, so this order sets the error a document with several faults gets.
// A check may keep what it parsed in `opened`, so nothing is parsed twice.
const CHECKS = [checkObject, checkVersion, checkShape, checkSource, translate, checkArch, checkHistory];

/**
 * Parses the text, runs the checks in order and draws the document; the first rejection wins.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(model + timeline): one JSON parse, the checks (one .arch parse, reused), one projection
 * - Cyclomatic Complexity (CC): 5 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 5.0 from those two; threshold <= 15
 * - Caching: none
 */
function decode(text, parse) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return fail('document-unreadable', `not JSON: ${e.message}`); }
  const opened = { parse };
  for (const check of CHECKS) {
    const rejection = check(doc, opened);
    if (rejection) return rejection;
  }
  // The fields are always what the text decides, whatever the file says; a share link may leave the timeline out.
  return draw(withArch({ version: DOC_VERSION, draft: opened.draft, positions: doc.positions, history: (doc.history ?? []).slice(-HISTORY_LIMIT) }, doc.arch, opened.arch));
}

/**
 * Rejects JSON that is not a plain object.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 4.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkObject(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return fail('document-unreadable', 'expected a JSON object');
}

/**
 * Rejects any format version but the current one; nothing is upgraded.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 3.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkVersion(doc) {
  if (doc.version !== DOC_VERSION) return fail('document-version-unsupported', `archline document version ${doc.version ?? 'none'} is not supported; expected ${DOC_VERSION}`, { version: doc.version });
}

/**
 * Rejects unknown fields, and missing or mistyped architecture text or positions.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(fields)
 * - Cyclomatic Complexity (CC): 5 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 5.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkShape(doc) {
  const extra = Object.keys(doc).find((k) => !SAVED.includes(k));
  if (extra) return fail('document-invalid', `document has an unknown field: ${extra}`, { field: extra });
  if (typeof doc.arch !== 'string' || !doc.positions || typeof doc.positions !== 'object') return fail('document-invalid', 'document is missing its architecture text or positions');
}

/**
 * Rejects a model source that is not an object with its text as a string; a missing one is no model.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 3.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkSource(doc) {
  if (doc.source != null && typeof doc.source?.text !== 'string') return fail('document-invalid', 'the model source text must be a string');
}

/**
 * Translates the model's source again with the injected eventline parser, into `opened.draft`; with no source there is
 * no draft, and with no parser a document that has one can't open.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(model): one eventline parse and translation
 * - Cyclomatic Complexity (CC): 4 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 4.0 from those two; threshold <= 15
 * - Caching: none
 */
function translate(doc, opened) {
  opened.draft = null;
  if (doc.source == null) return undefined;
  if (!opened.parse) return serviceError('parser-unavailable', 'the eventline parser is needed to open a document with a model', { service: 'eventline-parser', operation: 'decode' });
  const r = importEventlineDsl(doc.source.text, { parse: opened.parse, name: doc.source.name });
  if (!r.ok) return r.error.kind === 'BusinessError' ? fail('document-invalid', `the eventline model no longer translates: ${r.error.message}`) : r;
  opened.draft = { source: r.value.source, ...r.value.draft };
  return undefined;
}

/**
 * Rejects architecture text with an error, naming its line when the diagnostic has one; keeps the parse in `opened.arch`.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(arch text): one parse, with the draft's ids so #id lines read as names
 * - Cyclomatic Complexity (CC): 4 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 4.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkArch(doc, opened) {
  opened.arch = parseArch(doc.arch, { ids: opened.draft?.ids, scoped: scopedOf(opened.draft) });
  const first = opened.arch.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('document-invalid', `the architecture text has an error${first.source.line ? ` on line ${first.source.line}` : ''}: ${first.message}`);
}

/**
 * Rejects a timeline that is not a list of entries; a missing timeline is an empty one.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(timeline)
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 3.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkHistory(doc) {
  const history = doc.history ?? [];
  if (!Array.isArray(history) || !history.every(isEntry)) return fail('document-invalid', 'document has an invalid timeline entry');
}

/**
 * Projects the opened document once, so a draft that cannot be drawn is rejected here and not in the app.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(model): one projection
 * - Cyclomatic Complexity (CC): 2 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 2.0 from those two; threshold <= 15
 * - Caching: none
 */
function draw(doc) {
  try { project(doc); } catch (e) { return fail('document-invalid', `document draft cannot be drawn: ${e.message}`); }
  return ok(doc);
}

// UTF-8 safe base64 for the #m= share hash.
export function encodeShare(doc) {
  const bytes = new TextEncoder().encode(encodeDocument(doc));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/**
 * Opens a #m= share hash; only a base64 failure is "share link is damaged", the document's own rejection passes through.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(hash length) plus decodeDocument
 * - Cyclomatic Complexity (CC): 2 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 2.0 from those two; threshold <= 15
 * - Caching: none
 */
export function decodeShare(hash, options) {
  let text;
  try { text = new TextDecoder().decode(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0))); } catch (e) { return fail('document-unreadable', `share link is damaged: ${e.message}`); }
  return decodeDocument(text, options);
}
