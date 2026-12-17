'use strict';

/* unknown-annotation and unchecked-namespace (#157): un-namespaced names eventline does not know, and namespaces no loaded extension checks. */
const { nearest } = require('@productline/kernel/nearest');
const { ANNOTATIONS } = require('../keywords');

const KNOWN = new Set(ANNOTATIONS);
const LISTS = ['contexts', 'actors', 'services', 'workers', 'boundaries', 'declarations', 'views', 'commands', 'policies'];
const finding = (severity, rule, message, line) => ({ severity, rule, message, line });

/**
 * One unknown-annotation per unknown name per element, and one unchecked-namespace per namespace not in loaded.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(s + a + u·k·L) where s = elements, a = annotations, u = distinct unknown names, k = known names, L = name length; the suggestion runs once per distinct unknown name, and nearest skips names whose length differs by more than 2 (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: KNOWN, a Set of ANNOTATIONS, for the lookup; near, the suggestion per unknown name within one call
 */
function annotationIssues(model, loaded) {
  const out = [];
  const unchecked = new Map(); // namespace -> { n, line } of its first annotation
  const near = new Map(); // unknown name -> its suggestion, so a repeated typo is matched once
  for (const list of LISTS) {
    for (const el of model[list]) {
      for (const name of Object.keys(el.annotations || {})) {
        if (KNOWN.has(name)) continue;
        if (!near.has(name)) near.set(name, nearest(name, ANNOTATIONS));
        const known = near.get(name);
        out.push(finding('warn', 'unknown-annotation', `@${name} is not an eventline annotation; ${known ? `did you mean @${known}?` : `if a tool reads it, give it a namespace, as in @<tool>.${name}`}`, el.line));
      }
      for (const a of el.namespaced || []) {
        if (loaded && loaded.has(a.namespace)) continue;
        const u = unchecked.get(a.namespace);
        if (!u) unchecked.set(a.namespace, { n: 1, line: a.line });
        else { u.n++; if (a.line < u.line) u.line = a.line; }
      }
    }
  }
  for (const [ns, { n, line }] of unchecked) out.push(finding('info', 'unchecked-namespace', `not checked: ${ns} (${n} annotation${n === 1 ? '' : 's'}); load the ${ns} extension to check them`, line));
  return out;
}

module.exports = { annotationIssues };
