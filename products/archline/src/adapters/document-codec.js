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
 * - Largest nested function: `decode` CC 22 counted by hand (21 before spec 006), branch cov 90.9%, CRAP 22.4; over the P1 targets (CC 12, CRAP 15), under the ceiling of 30
 * - Caching: none
 */
export function decodeDocument(text) {
  try { return decode(text); } catch (e) { return unexpectedError(e); }
}

function decode(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return fail('document-unreadable', `not JSON: ${e.message}`); }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return fail('document-unreadable', 'expected a JSON object');
  if (doc.version !== DOC_VERSION) return fail('document-version-unsupported', `archline document version ${doc.version ?? 'none'} is not supported; expected ${DOC_VERSION}`, { version: doc.version });
  const extra = Object.keys(doc).find((k) => !SAVED.includes(k));
  if (extra) return fail('document-invalid', `document has an unknown field: ${extra}`, { field: extra });
  if (typeof doc.arch !== 'string' || !Array.isArray(doc.requirements) || !doc.positions || typeof doc.positions !== 'object') return fail('document-invalid', 'document is missing its architecture text, requirements or positions');
  const parsed = parseArch(doc.arch);
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('document-invalid', `the architecture text has an error${first.source.line ? ` on line ${first.source.line}` : ''}: ${first.message}`);
  doc = withArch({ version: DOC_VERSION, draft: doc.draft ?? null, requirements: doc.requirements, positions: doc.positions }, doc.arch);
  const sourceText = doc.draft?.source?.text;
  if (sourceText !== undefined && typeof sourceText !== 'string') return fail('document-invalid', 'the model source text must be a string');
  const shapeless = doc.requirements.find((r) => r === null || typeof r !== 'object');
  if (shapeless !== undefined) return fail('document-invalid', `invalid requirement in document: expected an object, found ${JSON.stringify(shapeless)}`, { requirement: shapeless });
  const unknown = doc.requirements.find((r) => !Object.hasOwn(REQUIREMENTS, r.name) || !REQUIREMENTS[r.name].params(r.params || {}).ok);
  if (unknown) return fail('document-invalid', `invalid requirement in document: ${unknown.name}`, { requirement: unknown });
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
