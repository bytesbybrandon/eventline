// Architecture through archline's exported functions only (spec 069, "Drawing" and "Bursts and undo").
import { importEventlineDsl, parseArch, archReferences, decodeDocument, createArchline, project, DOC_VERSION } from 'archline-axi';
import { isEmptyModel } from './record.js';

const NO_MODEL = { ok: true, source: null, draft: null, value: null };

// The model as archline reads it: text with no statements is no model (`source: null`), archline's baseline.
export function translate(text, parse) {
  if (isEmptyModel(text, parse)) return NO_MODEL;
  const r = importEventlineDsl(String(text), { parse, name: null });
  return r.ok ? { ok: true, source: r.value.source, draft: { source: r.value.source, ...r.value.draft }, value: r.value } : { ok: false, message: r.error.message };
}

// "Can be drawn" (FR-004).
export const drawable = (text, parse) => translate(text, parse).ok;

// The current text, else `drawn`, else nothing to draw.
function draftOf(record, parse) {
  const now = translate(record.text, parse);
  if (now.ok) return { t: now, from: now.source ? 'text' : null };
  const drawn = record.project?.drawn;
  const before = typeof drawn === 'string' ? translate(drawn, parse) : null;
  if (before?.ok) return { t: before, from: before.source ? 'drawn' : null };
  return { t: now, from: null };
}

const failed = (from, diagnostics) => ({ ok: false, from, diagnostics, unplaced: [] });

/**
 * Opens a project's Architecture: translate, then the gate parseArch(text, archReferences(draft)), then decodeDocument.
 * decodeDocument alone accepts some text the gate rejects, so it is never the only check. Nothing throws, and a failure
 * here never keeps the Model from opening (FR-016). `unplaced` lists position keys that name no drawn node; they are kept.
 */
export function openArchitecture(record, { parse }) {
  const arch = record.project?.architecture;
  if (!arch) return null;
  const { t, from } = draftOf(record, parse);
  if (!t.ok) return failed(null, [{ severity: 'error', rule: 'model', message: t.message }]);
  const gate = parseArch(arch.text, archReferences(t.draft));
  if (!gate.ok) return failed(from, gate.diagnostics);
  const positions = arch.positions ?? {};
  const d = decodeDocument(JSON.stringify({ version: DOC_VERSION, arch: arch.text, source: t.source, positions, history: arch.timeline ?? [] }), { parse });
  if (!d.ok) return failed(from, [...gate.diagnostics, { severity: 'error', rule: 'document', message: d.error.message }]);
  const drawnKeys = new Set(project(d.value).nodes.map((n) => n.id));
  return { ok: true, from, diagnostics: gate.diagnostics, unplaced: Object.keys(positions).filter((k) => !drawnKeys.has(k)), doc: d.value };
}

/**
 * The one timeline entry a burst writes: archline's updateModel on the document as it was before the burst. None when
 * that document did not open or had no model (updateModel needs one), or when the new text does not draw or is empty.
 */
export function burstEntry(before, afterText, { parse, now, uuid }) {
  const opened = openArchitecture(before, { parse });
  if (!opened?.ok || !opened.doc.draft) return null;
  const t = translate(afterText, parse);
  if (!t.ok || !t.source) return null;
  const archline = createArchline({ clock: { now: () => new Date(now()).toISOString() }, ids: { next: uuid } });
  const u = archline.updateModel(opened.doc, t.value);
  const last = u.ok ? u.value.history.at(-1) : null;
  return last && last.id !== opened.doc.history.at(-1)?.id ? last : null;
}
