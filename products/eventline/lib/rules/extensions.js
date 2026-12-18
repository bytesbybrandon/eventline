'use strict';

/*
 * Extensions in check (#157, #158, #159): loads extension definitions with the kernel and hands each namespaced annotation, each extension block and each sidecar of a loaded namespace to its parser.
 * check() requires this module only when extensions are given, and scripts/build-site.js replaces it with a stub,
 * so the kernel's registry and carrier code never enter the browser bundle.
 */
const { createRegistry, runCarrier, buildOverlay, runRules, KernelError, ids } = require('@productline/kernel');
const Model = require('../model');
const { RULES, PROFILE_DEFS } = require('./catalogue');
const { resolve } = require('./profiles');
const { KINDS } = require('./ids');
const { version } = require('../../package.json');

/* ids.js names kinds for messages; the kernel names them for element keys. */
const KERNEL_KIND = { command: 'command', 'read model': 'view', boundary: 'boundary', policy: 'policy', event: 'event', actor: 'actor', service: 'service', worker: 'worker', context: 'context' };

/* What load() read for a model (#159): its sidecars and its source map. A model from parse() has no record, so it reads no sidecar. */
const FILES = new WeakMap();
const attach = (model, record) => FILES.set(model, record);
const filesOf = (model) => FILES.get(model) || null;

let HOST = null;
/* eventline as the registry's host: the catalogue's rules, every one core (no checks; they run in check()), and the four profiles (#160). */
function host() {
  if (!HOST) {
    HOST = {
      namespace: 'eventline',
      version,
      rules: RULES.map((r) => ({ id: r.id, severity: r.severity, category: r.category, title: r.title, why: r.why, fix: r.fix, profile: r.profile, tier: r.tier })),
      profiles: PROFILE_DEFS,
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

/* A kernel or extension finding of an inline or block carrier, its joined line taken from its source (runCarrier gets the joined start line). */
const at = (f, line) => ({ ...f, line: f.source ? f.source.line : line });

/**
 * runCarrier for one block or sidecar; what it throws becomes one error at where (#158's FR-013), and null is returned.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(1) plus the extension's parser (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function carry(registry, ns, carrier, text, opts, where, found) {
  try {
    return runCarrier(registry, ns, carrier, text, opts);
  } catch (e) {
    // what the parser reported before it threw is dropped with the throw; the error stands for the block or sidecar
    found.push(e instanceof KernelError ? { ...e.findings[0], ...where } : { severity: 'error', rule: 'parse', namespace: ns, tier: 'invariant', message: e.message, ...where });
    return null;
  }
}

/**
 * Every sidecar load() read for a loaded namespace (#159), in its order; findings have no joined line, only their source in the sidecar.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(c) plus the extensions' parsers, where c = sidecars (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 90.9% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function sidecars(registry, model, index, loaded, record, found) {
  const entries = [];
  for (const s of record ? record.sidecars : []) {
    if (!loaded.has(s.namespace)) continue;
    const r = carry(registry, s.namespace, 'sidecar', s.text, { model, index, file: s.name, line: 1 }, { line: null, source: { file: s.name, line: 1, endLine: 1 } }, found);
    if (!r) continue;
    for (const f of r.findings) found.push({ ...f, line: null });
    for (const e of r.entries) entries.push([s.namespace, e, null]);
  }
  return entries;
}

/**
 * For a model load() read, inline and block sources in their file's numbering (#159); joined keeps each new source's joined line for fact-twice.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(n log F) where n = entries, F = files (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 1.0 measured; threshold <= 10
 * - Caching: none
 */
function toFiles(entries, sources, joined) {
  return entries.map(([ns, e, line]) => {
    // a line no range covers (a single file with lone \r endings, a known limit) keeps its joined source
    const source = line === null ? e.source : sources.locate('model', e.source.line, e.source.endLine) || e.source;
    joined.set(source, line);
    return [ns, { ...e, source }];
  });
}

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
  return entries.sort((x, y) => x[0] - y[0]).map(([, ns, e]) => [ns, e, e.source.line]);
}

/**
 * Every extension block of a loaded namespace through its block parser, in written order.
 * A block whose parser is missing, returns no list or throws is one error at the block's line, and gives no entries.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(b) plus the extensions' parsers, where b = blocks (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 6.0 measured; threshold <= 10
 * - Caching: none
 */
function blocks(registry, model, index, loaded, found) {
  const entries = [];
  for (const b of model.extensionBlocks) {
    if (!loaded.has(b.namespace)) continue;
    const r = carry(registry, b.namespace, 'block', b.text, { model, index, line: b.line }, { line: b.line }, found);
    if (!r) continue;
    for (const f of r.findings) found.push(at(f, b.line));
    for (const e of r.entries) entries.push([b.namespace, e, e.source.line]);
  }
  return entries;
}

/* The registry of a set of extensions, for the board (#160), built once per list. */
const REGISTRIES = new WeakMap();
function registryFor(extensions) {
  if (!REGISTRIES.has(extensions)) REGISTRIES.set(extensions, createRegistry(extensions, { host: host() }));
  return REGISTRIES.get(extensions);
}

/**
 * Loads the extensions (a KernelError when the set cannot load) and runs every namespaced annotation and extension block of a loaded namespace through the kernel.
 * Returns the loaded namespaces, the kernel's and the extensions' findings with line taken from their source,
 * and per loaded namespace its overlay and the sources of its element facts (inline first, then blocks, then the sidecars load() read).
 * For a model load() read, sources are in each file's numbering and the overlay merge's fact-twice findings are reported (#159).
 * Then the profile list resolves against the registry and the loaded extensions' rules run on the overlays (#160):
 * their findings come back in ruleFindings with the rule's profile, a rule that failed as a rule-failed finding in findings.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(s + n log n + b + c) plus the extensions' parsers, where s = statements, n = namespaced annotations, b = blocks, c = sidecars; with a load() record, O(n log F) more to map sources to F files (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: the host definition is built once
 */
function run(model, extensions, names = ['core']) {
  const registry = createRegistry(extensions, { host: host() });
  const loaded = new Set(extensions.map((e) => e.namespace));
  const list = elements(model);
  const index = ids.createIndex(list);
  const record = filesOf(model);
  const found = [];
  const all = [...inline(registry, model, list, index, loaded, found), ...blocks(registry, model, index, loaded, found), ...sidecars(registry, model, index, loaded, record, found)];
  const joined = new Map();
  const entries = record ? toFiles(all, record.sources, joined) : all;
  const overlays = {};
  const factSources = {};
  for (const ns of loaded) {
    const built = buildOverlay(ns, entries.filter(([n]) => n === ns).map(([, e]) => e));
    overlays[ns] = built.overlay;
    factSources[ns] = built.sources;
    // fact-twice names file:line, so it is reported only when load() gave the sources a file
    if (record) for (const f of built.findings) found.push({ ...f, line: joined.get(f.source) });
  }
  const profiles = resolve(names, registry);
  const ruleFindings = [];
  for (const f of runRules(registry, { model, overlays, profiles })) {
    if (f.rule === 'rule-failed') found.push(f);
    else ruleFindings.push({ ...f, profile: registry.get(f.namespace).rules.find((r) => r.id === f.rule).profile || 'core' });
  }
  const rule = (ns, id) => { const d = registry.get(ns); return d ? d.rules.find((r) => r.id === id) : undefined; };
  return { loaded, findings: found.map(shape), overlays, factSources, profiles, ruleFindings, rule };
}

/* eventline's view of a kernel or extension finding; source only where check() has it (sidecars and fact-twice, #159). */
const shape = (f) => {
  if (f.rule === 'rule-failed') return f;
  const { severity, rule, namespace, tier, message, line, source } = f;
  return source && source.file ? { severity, rule, namespace, tier, message, line, source } : { severity, rule, namespace, tier, message, line };
};

module.exports = { run, elements, attach, filesOf, registryFor };
