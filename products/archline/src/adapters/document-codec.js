// Boundary for documents coming from storage, share links or files: shape check and version gate, no eval.
import { ok, fail } from '../domain/result.js';
import { DOC_VERSION, withArch } from '../domain/decider.js';
import { project } from '../domain/projection.js';
import { HISTORY_LIMIT, isEntry } from '../domain/history.js';
import { parseArch } from '../domain/arch/index.js';

export function decodeDocument(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return fail('document-unreadable', `not JSON: ${e.message}`); }
  if (!doc || typeof doc !== 'object') return fail('document-unreadable', 'expected a JSON object');
  if (doc.version !== DOC_VERSION) return fail('document-version-unsupported', `archline document version ${doc.version ?? 'none'} is not supported; expected ${DOC_VERSION}`, { version: doc.version });
  if (typeof doc.arch !== 'string' || !doc.positions || typeof doc.positions !== 'object') return fail('document-invalid', 'document is missing its architecture text or positions');
  const parsed = parseArch(doc.arch);
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('document-invalid', `the architecture text has an error${first.source.line ? ` on line ${first.source.line}` : ''}: ${first.message}`);
  // A share link leaves the history out when it would be too long.
  const history = doc.history ?? [];
  if (!Array.isArray(history) || !history.every(isEntry)) return fail('document-invalid', 'document has an invalid timeline entry');
  // The fields are always what the text decides, whatever the file says.
  doc = withArch({ version: DOC_VERSION, draft: doc.draft ?? null, positions: doc.positions, history: history.slice(-HISTORY_LIMIT) }, doc.arch);
  const sourceText = doc.draft?.source?.text;
  if (sourceText !== undefined && typeof sourceText !== 'string') return fail('document-invalid', 'the model source text must be a string');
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
