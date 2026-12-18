'use strict';

/* The conformance suite an extension's own tests call. Node only: it uses vm and assert, so it is not reachable from index.js.
 *   conformance({ file, host, requires, samples })
 *     file      the module that exports the definition under test
 *     host      true when file exports the host definition, or the module file of a host definition the extension requires
 *     requires  module files of the extensions it requires
 *     samples   { model, elements, inline: [{ element, kind, name, raw, line }], block, sidecar, overlays }
 * Throws an AssertionError naming the check: namespacing, isolation, determinism, carrier equivalence, purity, or rules (a rule that failed).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KERNEL = __dirname;
const EXPORTS = require('./package.json').exports;

const fail = (check, detail) => assert.fail(`${check}: ${detail}`);

/* Loads modules into one bare context: relative files and @productline/kernel only, no process, no Node modules. */
function sandbox() {
  const context = vm.createContext({});
  const cache = new Map();
  const resolveFile = (base) => [base, `${base}.js`, path.join(base, 'index.js')].find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  const kernelFile = (spec) => {
    const sub = spec === '@productline/kernel' ? '.' : `.${spec.slice('@productline/kernel'.length)}`;
    const target = sub === './conformance' ? null : EXPORTS[sub];
    return typeof target === 'string' && target.endsWith('.js') ? path.join(KERNEL, target) : null;
  };
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const require = (spec) => {
      let target;
      if (spec.startsWith('.')) target = resolveFile(path.resolve(path.dirname(file), spec));
      else if (spec === '@productline/kernel' || spec.startsWith('@productline/kernel/')) target = kernelFile(spec);
      if (!target) throw new Error(`${path.basename(file)} requires ${spec}; an extension must stay pure`);
      return load(target);
    };
    const wrapper = vm.runInContext(`(function (module, exports, require) {${fs.readFileSync(file, 'utf8')}\n})`, context, { filename: file });
    wrapper(module, module.exports, require);
    return module.exports;
  };
  return load;
}

const PURITY = /requires .*must stay pure|process is not defined|fetch is not defined|setTimeout is not defined|setInterval is not defined/;

/* Runs f, turning an escape from the sandbox into a purity failure. */
function pure(f) {
  try {
    return f();
  } catch (err) {
    if (PURITY.test(err && err.message)) fail('purity', err.message);
    throw err;
  }
}

function conformance({ file, host, requires = [], samples }) {
  const load = sandbox();
  const k = pure(() => load(path.join(KERNEL, 'index.js')));
  const ext = pure(() => load(path.resolve(file)));
  const hostDef = host === true ? ext : host ? pure(() => load(path.resolve(host))) : undefined;
  const others = requires.map((f) => pure(() => load(path.resolve(f))));
  const registry = k.createRegistry(host === true ? others : [...others, ext], { host: hostDef });
  const ns = ext.namespace;

  const run = (s) => {
    const index = k.ids.createIndex(s.elements || []);
    const at = (line, f) => ({ model: s.model, index, file: f, line });
    const carriers = {};
    const findings = [];
    const keep = (r) => { findings.push(...r.findings); return r.entries; };
    if (s.inline && Object.keys(ext.annotations).length) carriers.inline = s.inline.flatMap((a) => keep(k.runCarrier(registry, ns, 'annotation', a, at(a.line || 1, 'inline'))));
    if (s.block !== undefined && ext.block) carriers.block = keep(k.runCarrier(registry, ns, 'block', s.block, at(1, 'block')));
    if (s.sidecar !== undefined && ext.sidecar) carriers.sidecar = keep(k.runCarrier(registry, ns, 'sidecar', s.sidecar, at(1, `sample.${ns}`)));
    const overlays = {};
    for (const [c, entries] of Object.entries(carriers)) {
      const built = k.buildOverlay(ns, entries);
      findings.push(...built.findings);
      overlays[c] = built.overlay;
    }
    const own = overlays.inline || overlays.block || overlays.sidecar || { namespace: ns, elements: {}, statements: [] };
    const all = { ...(s.overlays || {}), [ns]: own };
    const ruleFindings = k.runRules(registry, { model: s.model, overlays: all });
    for (const f of ruleFindings) {
      if (f.rule !== 'rule-failed') continue;
      // rule-failed keeps the kernel's own message after "failed: "; its cause says which check broke.
      if (f.cause === 'rule-outside') fail('namespacing', f.message.slice(f.message.indexOf('failed: ') + 8));
      fail('rules', f.message);
    }
    // Isolation: every overlay read is recorded, so a rule that catches the refusal still fails.
    const denied = [];
    for (const r of registry.rules()) {
      if (r.namespace !== ns || typeof r.check !== 'function') continue;
      const view = k.createView(registry, ns, { model: s.model, overlays: all });
      const may = registry.readable(ns);
      const spy = { namespace: ns, model: view.model, overlay: (n) => { if (!may.includes(n)) denied.push(`${r.id} read ${n}`); return view.overlay(n); } };
      try { r.check(spy); } catch (err) { if (!(err && err.name === 'KernelError')) throw err; }
    }
    return { carriers, overlays, findings: [...findings, ...ruleFindings], denied };
  };

  const first = pure(() => run(structuredClone(samples)));

  for (const f of first.findings) if (f.namespace !== ns && f.namespace !== 'kernel') fail('namespacing', `a finding of ${ns} names namespace ${f.namespace}`);
  for (const entries of Object.values(first.carriers)) {
    for (const e of entries) if (typeof e.kind === 'string' && /[.:]/.test(e.kind)) fail('namespacing', `statement kind ${e.kind} names namespace ${e.kind.split(/[.:]/)[0]}`);
  }

  if (first.denied.length) fail('isolation', `${ns} rule ${first.denied[0]}, which ${ns} does not require`);

  const second = pure(() => run(structuredClone(samples)));
  try {
    assert.deepStrictEqual(second, first);
  } catch {
    fail('determinism', `the same samples gave different results on a second run`);
  }

  const built = Object.entries(first.overlays);
  for (const [c, o] of built.slice(1)) {
    try {
      assert.deepStrictEqual(o.elements, built[0][1].elements);
    } catch {
      const missing = Object.keys(built[0][1].elements).find((key) => JSON.stringify(o.elements[key]) !== JSON.stringify(built[0][1].elements[key])) || Object.keys(o.elements)[0];
      fail('carrier equivalence', `the ${c} facts differ from the ${built[0][0]} facts at ${missing}`);
    }
  }
  if (first.overlays.block && first.overlays.sidecar) {
    const strip = (o) => o.statements.map(({ source, ...rest }) => rest);
    try {
      assert.deepStrictEqual(strip(first.overlays.sidecar), strip(first.overlays.block));
    } catch {
      fail('carrier equivalence', 'the sidecar statements differ from the block statements');
    }
  }
}

module.exports = { conformance };
