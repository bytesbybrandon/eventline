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
  const unknown = doc.requirements.find((r) => !REQUIREMENTS[r.name] || !REQUIREMENTS[r.name].params(r.params || {}).ok);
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

export function decodeShare(hash) {
  let text;
  try { text = new TextDecoder().decode(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0))); } catch (e) { return fail('document-unreadable', `share link is damaged: ${e.message}`); }
  return decodeDocument(text);
}
