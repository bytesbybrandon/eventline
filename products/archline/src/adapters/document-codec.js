// Boundary for documents coming from storage, share links or files: shape check and version gate, no eval.
import { ok, fail } from '../domain/result.js';
import { DOC_VERSION } from '../domain/decider.js';
import { MODES } from '../domain/graph.js';
import { REQUIREMENTS } from '../domain/requirements.js';
import { project } from '../domain/projection.js';

export function decodeDocument(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return fail('document-unreadable', `not JSON: ${e.message}`); }
  if (!doc || typeof doc !== 'object') return fail('document-unreadable', 'expected a JSON object');
  if (doc.version !== DOC_VERSION) return fail('document-version-unsupported', `archline document version ${doc.version ?? 'none'} is not supported; expected ${DOC_VERSION}`, { version: doc.version });
  if (!MODES.includes(doc.mode) || !Array.isArray(doc.requirements) || typeof doc.positions !== 'object') return fail('document-invalid', 'document is missing mode, requirements or positions');
  const unknown = doc.requirements.find((r) => !REQUIREMENTS[r.name] || !REQUIREMENTS[r.name].params(r.params || {}).ok);
  if (unknown) return fail('document-invalid', `invalid requirement in document: ${unknown.name}`, { requirement: unknown });
  try { project(doc); } catch (e) { return fail('document-invalid', `document draft cannot be drawn: ${e.message}`); }
  return ok(doc);
}

// UTF-8 safe base64 for the #m= share hash.
export function encodeShare(doc) {
  const bytes = new TextEncoder().encode(JSON.stringify(doc));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function decodeShare(hash) {
  try {
    const bin = atob(hash);
    return decodeDocument(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch (e) { return fail('document-unreadable', `share link is damaged: ${e.message}`); }
}
