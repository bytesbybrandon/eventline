'use strict';

/* unknown-annotation and unchecked-namespace (#157): un-namespaced names eventline does not know, and namespaces no loaded extension checks. */
const { nearest } = require('@productline/kernel/nearest');
const { acceptRule } = require('@productline/kernel/diagnostics');
const { ANNOTATIONS } = require('../keywords');

const KNOWN = new Set(ANNOTATIONS);
const LISTS = ['contexts', 'actors', 'services', 'workers', 'boundaries', 'declarations', 'views', 'commands', 'policies'];
const finding = (severity, rule, message, line) => ({ severity, rule, message, line });

/**
 * unknown-annotation: one finding per unknown name per element, with the nearest known name or a hint to add a namespace.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s + a + u·k·L) where s = elements, a = annotations, u = distinct unknown names, k = known names, L = name length; the suggestion runs once per distinct unknown name, and nearest skips names whose length differs by more than 2 (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: KNOWN, a Set of ANNOTATIONS, for the lookup; near, the suggestion per unknown name within one call
 */
function unknownAnnotations(model) {
  const out = [];
  const near = new Map(); // unknown name -> its suggestion, so a repeated typo is matched once
  for (const list of LISTS) {
    for (const el of model[list]) {
      for (const name of Object.keys(el.annotations || {})) {
        if (KNOWN.has(name)) continue;
        if (!near.has(name)) near.set(name, nearest(name, ANNOTATIONS));
        const known = near.get(name);
        out.push(finding('warn', 'unknown-annotation', `@${name} is not an eventline annotation; ${known ? `did you mean @${known}?` : `if a tool reads it, give it a namespace, as in @<tool>.${name}`}`, el.line));
      }
    }
  }
  return out;
}

/**
 * unchecked-namespace: one finding per namespace that no loaded extension checks, with its counts of annotations, blocks and @accepts
 * naming its rules (#160), at the earliest of them.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s + n + b + a) where s = elements, n = namespaced annotations, b = extension blocks, a = @accept annotations (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: none
 */
function uncheckedNamespaces(model, loaded) {
  const unchecked = new Map(); // namespace -> { n: [annotations, blocks, accepts], line } of its earliest one
  const tally = (ns, line, i) => {
    if (loaded && loaded.has(ns)) return;
    const u = unchecked.get(ns) || unchecked.set(ns, { n: [0, 0, 0], line }).get(ns);
    u.n[i]++;
    if (line < u.line) u.line = line;
  };
  for (const list of LISTS) for (const el of model[list]) for (const a of el.namespaced || []) tally(a.namespace, a.line, 0);
  for (const b of model.extensionBlocks) tally(b.namespace, b.line, 1);
  for (const list of LISTS) for (const el of model[list]) for (const a of [].concat((el.annotations && el.annotations.accept) || [])) {
    const ref = a && typeof a === 'object' ? acceptRule(a.rule) : null;
    if (ref && ref.namespace !== 'eventline' && ref.namespace !== 'kernel') tally(ref.namespace, el.line, 2);
  }
  const count = (n, word) => (n ? [`${n} ${word}${n === 1 ? '' : 's'}`] : []);
  return [...unchecked].map(([ns, { n, line }]) => finding('info', 'unchecked-namespace', `not checked: ${ns} (${[...count(n[0], 'annotation'), ...count(n[1], 'block'), ...count(n[2], 'accept')].join(', ')}); load the ${ns} extension to check them`, line));
}

/* Both rules; loaded is the set of namespaces whose extension is loaded, if any. */
const annotationIssues = (model, loaded) => [...unknownAnnotations(model), ...uncheckedNamespaces(model, loaded)];

module.exports = { annotationIssues };
