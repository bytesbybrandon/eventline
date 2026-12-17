'use strict';

/*
 * Extensions in check (#157): loads extension definitions with the kernel and hands each namespaced annotation of a loaded namespace to its parser.
 * check() requires this module only when extensions are given, and scripts/build-site.js replaces it with a stub,
 * so the kernel's registry and carrier code never enter the browser bundle.
 */
const { createRegistry, runCarrier, ids } = require('@productline/kernel');
const Model = require('../model');
const { RULES } = require('./catalogue');
const { KINDS } = require('./ids');
const { version } = require('../../package.json');

/* ids.js names kinds for messages; the kernel names them for element keys. */
const KERNEL_KIND = { command: 'command', 'read model': 'view', boundary: 'boundary', policy: 'policy', event: 'event', actor: 'actor', service: 'service', worker: 'worker', context: 'context' };

let HOST = null;
/* eventline as the registry's host: the catalogue's rules (no checks; they run as before) and the four profiles. #160 extends it. */
function host() {
  if (!HOST) {
    HOST = {
      namespace: 'eventline',
      version,
      rules: RULES.map((r) => ({ id: r.id, severity: r.severity, category: r.category, title: r.title, why: r.why, fix: r.fix, profile: r.profile, tier: r.profile === 'core' ? 'core' : 'extension' })),
      profiles: { core: {}, workshop: { includes: ['eventline:eventmodeling'] }, eventmodeling: {}, slicerm: { includes: ['eventline:eventmodeling'] } },
    };
  }
  return HOST;
}

/**
 * One element per element of the model, as lib/rules/ids.js identifies it (#154), with the namespaced annotations of all its blocks.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(s) where s = statements, with one Map (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none
 */
function elements(model) {
  const byKey = new Map();
  for (const [list, word, , identity] of KINDS) {
    const kind = KERNEL_KIND[word];
    model[list].forEach((x, i) => {
      const key = `${kind}\u0000${identity ? identity(x) : i}`;
      let el = byKey.get(key);
      if (!el) {
        const name = kind === 'policy' ? x.name || Model.policyLabel(x) : x.name;
        el = { kind, name, line: x.line, namespaced: [] };
        if (x.context) el.context = x.context;
        byKey.set(key, el);
      }
      if (x.id && !el.id) el.id = x.id;
      if (x.namespaced) el.namespaced.push(...x.namespaced);
    });
  }
  return [...byKey.values()];
}

/**
 * Loads the extensions (a KernelError when the set cannot load) and runs every namespaced annotation of a loaded namespace through the kernel.
 * Returns the loaded namespaces and the kernel's and the extensions' findings, with line taken from their source.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(s + n) plus the extensions' parsers, where s = statements and n = namespaced annotations (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 90.9% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: the host definition is built once
 */
function run(model, extensions) {
  const registry = createRegistry(extensions, { host: host() });
  const loaded = new Set(extensions.map((e) => e.namespace));
  const list = elements(model);
  const index = ids.createIndex(list);
  const found = [];
  for (const el of list) {
    const mine = el.namespaced.filter((a) => loaded.has(a.namespace));
    if (!mine.length) continue;
    const k = index.keyOf(el);
    if (k.finding) { found.push({ ...k.finding, line: mine[0].line }); continue; }
    for (const a of mine) {
      const r = runCarrier(registry, a.namespace, 'annotation', { name: a.name, raw: a.raw, element: k.key, kind: el.kind }, { model, index, line: a.line });
      for (const f of r.findings) found.push({ ...f, line: f.source ? f.source.line : a.line });
    }
  }
  return { loaded, findings: found.map(({ severity, rule, namespace, tier, message, line }) => ({ severity, rule, namespace, tier, message, line })) };
}

module.exports = { run, elements };
