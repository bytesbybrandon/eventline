'use strict';

/* buildOverlay merges a namespace's entries; createView gives a rule the overlays it may read. */
const { KernelError, kernel } = require('./diagnostics');
const { readonly } = require('./readonly');

const at = (s) => `${s.file}:${s.line}`;

/* entries in carrier order: inline, then blocks, then sidecars. Element facts go to elements, their sources to sources; the rest are statements. */
function buildOverlay(namespace, entries) {
  const elements = {};
  const sources = {};
  const statements = [];
  const findings = [];
  for (const e of entries) {
    if (!('element' in e)) { statements.push(e); continue; }
    const facts = elements[e.element] || (elements[e.element] = {});
    const where = sources[e.element] || (sources[e.element] = {});
    if (e.name in facts) {
      findings.push(kernel(`${e.name} on ${e.element} is written twice, at ${at(where[e.name])} and ${at(e.source)}`, 'fact-twice', { source: e.source }));
      continue;
    }
    facts[e.name] = e.value;
    where[e.name] = e.source;
  }
  return { overlay: { namespace, elements, statements }, sources, findings };
}

const empty = (namespace) => ({ namespace, elements: {}, statements: [] });

/* A rule's view: the model and the overlays of its own and required namespaces, read only. */
function createView(registry, namespace, { model, overlays = {} } = {}) {
  const may = registry.readable(namespace);
  return Object.freeze({
    namespace,
    model: readonly(model),
    overlay(ns) {
      if (!may.includes(ns)) throw new KernelError([kernel(`Extension ${namespace} cannot read the overlay of ${ns}; it does not require ${ns}`, 'overlay-denied')]);
      return readonly(overlays[ns] || empty(ns));
    },
  });
}

module.exports = { buildOverlay, createView };
