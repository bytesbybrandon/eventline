'use strict';

/*
 * Extensions in check (#157, #158): loads extension definitions with the kernel and hands each namespaced annotation and each extension block of a loaded namespace to its parser.
 * check() requires this module only when extensions are given, and scripts/build-site.js replaces it with a stub,
 * so the kernel's registry and carrier code never enter the browser bundle.
 */
const { createRegistry, runCarrier, buildOverlay, KernelError, ids } = require('@productline/kernel');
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

/* A kernel or extension finding, its line taken from its source. */
const at = (f, line) => ({ ...f, line: f.source ? f.source.line : line });

/**
 * Every namespaced annotation of a loaded namespace through its parser; the entries in written order (by the offset of the "@"), the findings in element order.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(s + n log n) plus the extensions' parsers, where s = statements and n = namespaced annotations (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function inline(registry, model, list, index, loaded, found) {
  const entries = [];
  for (const el of list) {
    const mine = el.namespaced.filter((a) => loaded.has(a.namespace));
    if (!mine.length) continue;
    const k = index.keyOf(el);
    if (k.finding) { found.push({ ...k.finding, line: mine[0].line }); continue; }
    for (const a of mine) {
      const r = runCarrier(registry, a.namespace, 'annotation', { name: a.name, raw: a.raw, element: k.key, kind: el.kind }, { model, index, line: a.line });
      for (const f of r.findings) found.push(at(f, a.line));
      for (const e of r.entries) entries.push([a.at, a.namespace, e]);
    }
  }
  return entries.sort((x, y) => x[0] - y[0]).map(([, ns, e]) => [ns, e]);
}

/**
 * Every extension block of a loaded namespace through its block parser, in written order.
 * A block whose parser is missing, returns no list or throws is one error at the block's line, and gives no entries.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(b) plus the extensions' parsers, where b = blocks (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function blocks(registry, model, index, loaded, found) {
  const entries = [];
  for (const b of model.extensionBlocks) {
    if (!loaded.has(b.namespace)) continue;
    let r;
    try {
      r = runCarrier(registry, b.namespace, 'block', b.text, { model, index, line: b.line });
    } catch (e) {
      // what the parser reported before it threw is dropped with the throw; the error stands for the block
      found.push(e instanceof KernelError ? { ...e.findings[0], line: b.line } : { severity: 'error', rule: 'parse', namespace: b.namespace, tier: 'invariant', message: e.message, line: b.line });
      continue;
    }
    for (const f of r.findings) found.push(at(f, b.line));
    for (const e of r.entries) entries.push([b.namespace, e]);
  }
  return entries;
}

/**
 * Loads the extensions (a KernelError when the set cannot load) and runs every namespaced annotation and extension block of a loaded namespace through the kernel.
 * Returns the loaded namespaces, the kernel's and the extensions' findings with line taken from their source,
 * and per loaded namespace its overlay and the sources of its element facts (inline first, then blocks; #159 adds sidecars and returns them from load()).
 * The overlay merge's fact-twice findings wait for #159, which gives sources a file.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(s + n log n + b) plus the extensions' parsers, where s = statements, n = namespaced annotations, b = blocks (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: the host definition is built once
 */
function run(model, extensions) {
  const registry = createRegistry(extensions, { host: host() });
  const loaded = new Set(extensions.map((e) => e.namespace));
  const list = elements(model);
  const index = ids.createIndex(list);
  const found = [];
  const entries = [...inline(registry, model, list, index, loaded, found), ...blocks(registry, model, index, loaded, found)];
  const overlays = {};
  const factSources = {};
  for (const ns of loaded) {
    const built = buildOverlay(ns, entries.filter(([n]) => n === ns).map(([, e]) => e));
    overlays[ns] = built.overlay;
    factSources[ns] = built.sources;
  }
  return { loaded, findings: found.map(({ severity, rule, namespace, tier, message, line }) => ({ severity, rule, namespace, tier, message, line })), overlays, factSources };
}

module.exports = { run, elements };
