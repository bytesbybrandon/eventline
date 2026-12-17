'use strict';

/* runCarrier: one parser of one loaded extension, with its ctx, giving entries with sources in the file's own numbering. */
const { KernelError, kernel, finding } = require('./diagnostics');
const { readonly } = require('./readonly');
const { kindWord, article, list, nearest } = require('./words');

const CARRIERS = ['annotation', 'block', 'sidecar'];

/**
 * input: { name, raw, element, kind } for an annotation, the text for a block or a sidecar.
 * at: { model, index, file, line }, line being the file line where the text starts.
 */
function runCarrier(registry, namespace, carrier, input, { model, index, file, line = 1 } = {}) {
  const ext = registry.get(namespace);
  if (!ext) throw new KernelError([kernel(`Extension ${namespace} is not loaded`, 'namespace-unknown')]);
  if (!CARRIERS.includes(carrier)) throw new KernelError([kernel(`Unknown carrier "${carrier}"; use ${CARRIERS.join(', ')}`, 'carrier-unsupported')]);
  const findings = [];
  // rel counts from 1 within the parsed text.
  const source = (rel = 1, relEnd = rel) => ({ file, line: line + rel - 1, endLine: line + relEnd - 1 });
  const ctx = Object.freeze({
    model: readonly(model),
    file,
    line,
    ref(text, kinds, rel) {
      const r = index.resolve(text, kinds);
      if (r.key) return r.key;
      findings.push({ ...r.finding, source: source(rel) });
      return null;
    },
    report({ message, line: rel, endLine: relEnd }) {
      findings.push(finding({ severity: 'error', rule: 'parse', namespace, tier: 'invariant', message, source: source(rel, relEnd || rel) }));
    },
  });

  if (carrier === 'annotation') {
    const { name, raw, element, kind } = input;
    const decl = ext.annotations[name];
    if (!decl) {
      const near = nearest(name, Object.keys(ext.annotations));
      findings.push(kernel(`@${namespace}.${name} is not an annotation of ${namespace}${near ? `; did you mean @${namespace}.${near}?` : ''}`, 'annotation-unknown', { source: source() }));
      return { entries: [], findings };
    }
    if (decl.on && !decl.on.includes(kind)) {
      findings.push(kernel(`@${namespace}.${name} goes on ${list(decl.on.map((k) => article(kindWord(k))), 'or')}, not on ${article(kindWord(kind))}`, 'annotation-kind', { source: source() }));
      return { entries: [], findings };
    }
    const value = decl.parse(raw, ctx);
    return { entries: value === undefined ? [] : [{ element, name, value, source: source() }], findings };
  }

  const decl = ext[carrier];
  if (!decl) throw new KernelError([kernel(`Extension ${namespace} has no ${carrier} parser`, 'carrier-unsupported')]);
  const out = decl.parse(input, ctx);
  if (!Array.isArray(out)) throw new KernelError([kernel(`The ${carrier} parser of ${namespace} must return a list`, 'carrier-unsupported')]);
  const entries = [];
  for (const e of out) {
    if (e === null || typeof e !== 'object') continue;
    if ('element' in e && !e.element) continue; // a reference that did not resolve, already reported
    const { line: rel, endLine: relEnd, ...rest } = e;
    entries.push({ ...rest, source: source(rel, relEnd || rel) });
  }
  return { entries, findings };
}

module.exports = { runCarrier };
