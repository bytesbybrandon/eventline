'use strict';

/* The finding shape, tiers, the kernel's own messages, and @accept rule text. */
const TIERS = Object.freeze(['invariant', 'core', 'extension']);
const SEVERITIES = Object.freeze(['error', 'warn', 'info']);

class KernelError extends Error {
  constructor(findings) {
    super(findings.map((f) => f.message).join('\n'));
    this.name = 'KernelError';
    this.findings = findings;
  }
}

const OPTIONAL = ['line', 'endLine', 'subject', 'source', 'category'];

/* A finding with its required fields checked; optional fields are copied only when given. */
function finding(fields) {
  const missing = ['severity', 'rule', 'namespace', 'tier', 'message'].filter((k) => typeof fields[k] !== 'string' || !fields[k]);
  if (missing.length) throw new KernelError([kernel(`A finding needs ${missing.join(', ')}`, 'finding-shape')]);
  if (!TIERS.includes(fields.tier)) throw new KernelError([kernel(`Unknown tier "${fields.tier}"; use ${TIERS.join(', ')}`, 'finding-shape')]);
  if (!SEVERITIES.includes(fields.severity)) throw new KernelError([kernel(`Unknown severity "${fields.severity}"; use ${SEVERITIES.join(', ')}`, 'finding-shape')]);
  const out = { severity: fields.severity, rule: fields.rule, namespace: fields.namespace, tier: fields.tier, message: fields.message };
  for (const k of OPTIONAL) if (fields[k] !== undefined) out[k] = fields[k];
  return out;
}

/* One of the kernel's own findings: namespace kernel, tier invariant, severity error. */
const kernel = (message, rule, extra = {}) => ({ severity: 'error', rule, namespace: 'kernel', tier: 'invariant', message, ...extra });

const RULE_TEXT = /^(?:([a-z][a-z0-9-]{0,63})\.)?([a-z][a-z0-9-]*)$/;

/* @accept rule text: "rule" and "eventline.rule" mean eventline; "ns.rule" names a namespace. */
function acceptRule(text) {
  const m = typeof text === 'string' && RULE_TEXT.exec(text.trim());
  return m ? { namespace: m[1] || 'eventline', rule: m[2] } : null;
}

const canAccept = (f) => f.tier !== 'invariant';

module.exports = { TIERS, SEVERITIES, KernelError, finding, kernel, acceptRule, canAccept };
