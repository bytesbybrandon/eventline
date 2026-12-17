// Boundary for documents coming from storage, share links or files: shape check and version gate, no eval.
import { ok, fail } from '../domain/result.js';
import { DOC_VERSION, withArch } from '../domain/decider.js';
import { MODES, PERSISTENCES, TOPOLOGIES, SHARES, MAX_INSTANCES, persistenceForMode } from '../domain/graph.js';
import { REQUIREMENTS } from '../domain/requirements.js';
import { project } from '../domain/projection.js';
import { parseArch } from '../arch/index.js';
import { printArch } from '../arch/edit.js';
import { slug } from '../arch/groupings.js';

// Version 2 had one style axis (its persistence followed from the mode), no topology (always a monolith), no
// service groupings and no per-service instance counts.
const fromV2 = (doc) => ({ ...doc, version: 3, persistence: persistenceForMode(doc.mode), topology: 'monolith', groupings: [], scaling: {} });

const isGrouping = (gr) => gr && typeof gr === 'object' && typeof gr.id === 'string' && typeof gr.label === 'string'
  && SHARES.includes(gr.share) && Array.isArray(gr.services) && gr.services.every((s) => typeof s === 'string');

const isScaling = (s) => s && typeof s === 'object' && !Array.isArray(s)
  && Object.values(s).every((n) => Number.isInteger(n) && n >= 1 && n <= MAX_INSTANCES);

function checkV3(doc) {
  if (!MODES.includes(doc.mode) || !PERSISTENCES.includes(doc.persistence) || !TOPOLOGIES.includes(doc.topology) || !Array.isArray(doc.groupings)) return fail('document-invalid', 'document is missing mode, persistence, topology or groupings');
  if (!doc.groupings.every(isGrouping)) return fail('document-invalid', 'document has an invalid service grouping');
  if (!isScaling(doc.scaling)) return fail('document-invalid', `document has an invalid service instance count; each must be a whole number from 1 to ${MAX_INSTANCES}`);
  return ok(doc);
}

// Version 3 kept style, groupings and counts as fields; version 4 writes them as .arch text. Grouping ids come from
// names now, so positions and counts keyed by an old id move to the new one. A name that would repeat gets a number.
function toV4(doc) {
  const labels = new Map((doc.draft?.services || []).map((s) => [s.key, s.label]));
  const name = (key) => labels.get(key) ?? key.replace(/^el:microservice:/, '');
  const used = new Set();
  const renamed = new Map();
  const groupings = doc.groupings.map((gr) => {
    const base = slug(gr.label) ? gr.label.trim().slice(0, 36) : 'Group';
    let label = base;
    for (let n = 2; used.has(slug(label)); n++) label = `${base} ${n}`;
    used.add(slug(label));
    renamed.set(gr.id, { id: slug(label), label });
    return { label, share: gr.share, names: gr.services.map(name) };
  });
  const scales = Object.entries(doc.scaling).flatMap(([key, instances]) => {
    if (!key.startsWith('og:')) return [{ name: name(key), instances }];
    const gr = renamed.get(key.slice(3));
    return gr ? [{ name: gr.label, instances }] : [];
  });
  const positions = {};
  for (const [key, p] of Object.entries(doc.positions)) {
    const m = /^og:([^/]+)(.*)$/.exec(key);
    const gr = m && renamed.get(m[1]);
    positions[gr ? `og:${gr.id}${m[2]}` : key] = p;
  }
  const arch = printArch({ style: doc, groupings, scales });
  return { version: 4, arch, draft: doc.draft ?? null, requirements: doc.requirements, positions };
}

export function decodeDocument(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { return fail('document-unreadable', `not JSON: ${e.message}`); }
  if (!doc || typeof doc !== 'object') return fail('document-unreadable', 'expected a JSON object');
  if (doc.version === 2) doc = fromV2(doc);
  if (doc.version === 3) {
    if (typeof doc.positions !== 'object' || !doc.positions) return fail('document-invalid', 'document is missing positions');
    const v3 = checkV3(doc);
    if (!v3.ok) return v3;
    doc = toV4(doc);
  }
  if (doc.version !== DOC_VERSION) return fail('document-version-unsupported', `archline document version ${doc.version ?? 'none'} is not supported; expected ${DOC_VERSION}`, { version: doc.version });
  if (typeof doc.arch !== 'string' || !Array.isArray(doc.requirements) || !doc.positions || typeof doc.positions !== 'object') return fail('document-invalid', 'document is missing its architecture text, requirements or positions');
  const parsed = parseArch(doc.arch);
  const first = parsed.diagnostics.find((d) => d.severity === 'error');
  if (first) return fail('document-invalid', `the architecture text has an error${first.source.line ? ` on line ${first.source.line}` : ''}: ${first.message}`);
  // The fields are always what the text decides, whatever the file says.
  doc = withArch({ version: DOC_VERSION, draft: doc.draft ?? null, requirements: doc.requirements, positions: doc.positions }, doc.arch);
  const sourceText = doc.draft?.source?.text;
  if (sourceText !== undefined && typeof sourceText !== 'string') return fail('document-invalid', 'the model source text must be a string');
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
