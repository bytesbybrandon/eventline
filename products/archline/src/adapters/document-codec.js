// Boundary for documents coming from storage, share links or files: shape check and version gate, no eval.
// archline is unreleased, so only the current format opens; there is no upgrade path for earlier ones.
import { ok, fail, unexpectedError } from '../domain/result.js';
import { DOC_VERSION, withArch } from '../domain/decider.js';
import { REQUIREMENTS } from '../domain/requirements.js';
import { project } from '../domain/projection.js';
import { parseArch } from '../domain/arch/index.js';

// What a document saves: facts only. Style, groupings and counts are derived from the .arch text on load.
const SAVED = ['version', 'arch', 'draft', 'requirements', 'positions'];

export function encodeDocument(doc) {
  return JSON.stringify(Object.fromEntries(SAVED.map((k) => [k, doc[k] ?? null])));
}

/**
 * Opens untrusted document text; every rejection is a result, and a stray throw is an UnexpectedError.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(model + requirements): one parse, one pass over requirements, one projection
 * - Cyclomatic Complexity (CC): 2 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 50% from `node --test --experimental-test-coverage --test-reporter=lcov` (below the 80% target: no JSON input reaches the catch-all, which stays as a guard); target >= 80%
 * - CRAP Score: 2.5 from those two; threshold <= 15
 * - Largest nested function: `checkShape` CC 6 counted by hand, branch cov 100%, CRAP 6.0 (`decode` was CC 22, CRAP 22.4 before #240)
 * - Caching: none
 */
export function decodeDocument(text) {
  try { return decode(text); } catch (e) { return unexpectedError(e); }
}

// Each check returns a rejection or undefined; the first rejection wins, so this order sets the error a document with several faults gets.
// A check may keep what it parsed in `opened`, so nothing is parsed twice.
const CHECKS = [checkObject, checkVersion, checkShape, checkArch, checkDraft, checkRequirements];

/**
 * Parses the text, runs the checks in order and draws the document; the first rejection wins.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(model + requirements): one JSON parse, the checks (one .arch parse, reused), one projection
 * - Cyclomatic Complexity (CC): 5 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 5.0 from those two; threshold <= 15
 * - Caching: none
 */
function decode(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return fail('document-unreadable', `not JSON: ${e.message}`); }
  const opened = {};
  for (const check of CHECKS) {
    const rejection = check(doc, opened);
    if (rejection) return rejection;
  }
  return draw(withArch({ version: DOC_VERSION, draft: doc.draft ?? null, requirements: doc.requirements, positions: doc.positions }, doc.arch, opened.arch));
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
 * Rejects unknown fields, and missing or mistyped architecture text, requirements or positions.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(fields)
 * - Cyclomatic Complexity (CC): 6 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 6.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkShape(doc) {
  const extra = Object.keys(doc).find((k) => !SAVED.includes(k));
  if (extra) return fail('document-invalid', `document has an unknown field: ${extra}`, { field: extra });
  if (typeof doc.arch !== 'string' || !Array.isArray(doc.requirements) || !doc.positions || typeof doc.positions !== 'object') return fail('document-invalid', 'document is missing its architecture text, requirements or positions');
}

/**
 * Rejects architecture text with an error, naming its line when the diagnostic has one; keeps the parse in `opened.arch`.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(arch text): one parse
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 3.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkArch(doc, opened) {
  opened.arch = parseArch(doc.arch);
  const first = opened.arch.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('document-invalid', `the architecture text has an error${first.source.line ? ` on line ${first.source.line}` : ''}: ${first.message}`);
}

/**
 * Rejects a draft whose model source text is not a string.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 5 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 5.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkDraft(doc) {
  const sourceText = doc.draft?.source?.text;
  if (sourceText !== undefined && typeof sourceText !== 'string') return fail('document-invalid', 'the model source text must be a string');
}

/**
 * Rejects a requirement that is not an object, or whose name or params the catalogue does not accept.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document or share link < 300 ms)
 * - Complexity: O(requirements)
 * - Cyclomatic Complexity (CC): 3 counted by hand (ESLint complexity rules); target <= 12
 * - Branch Coverage: 100% from `node --test --experimental-test-coverage --test-reporter=lcov`; target >= 80%
 * - CRAP Score: 3.0 from those two; threshold <= 15
 * - Caching: none
 */
function checkRequirements(doc) {
  const shapeless = doc.requirements.find((r) => r === null || typeof r !== 'object');
  if (shapeless !== undefined) return fail('document-invalid', `invalid requirement in document: expected an object, found ${JSON.stringify(shapeless)}`, { requirement: shapeless });
  const unknown = doc.requirements.find((r) => !Object.hasOwn(REQUIREMENTS, r.name) || !REQUIREMENTS[r.name].params(r.params || {}).ok);
  if (unknown) return fail('document-invalid', `invalid requirement in document: ${unknown.name}`, { requirement: unknown });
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
export function decodeShare(hash) {
  let text;
  try { text = new TextDecoder().decode(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0))); } catch (e) { return fail('document-unreadable', `share link is damaged: ${e.message}`); }
  return decodeDocument(text);
}
