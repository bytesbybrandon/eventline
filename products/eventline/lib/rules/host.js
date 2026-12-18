'use strict';

/*
 * eventline's host definition for the kernel registry (#161): every catalogue rule, tier core, and the four profiles.
 * The eventmodeling and slicerm rule sets are checks, each carried by its set's first rule and reporting only rules of its set,
 * as an extension's rules are; core rules have no check and run built in. The version is added by lib/rules/extensions.js,
 * since the conformance suite loads this module where package.json cannot be read.
 * With extensions the kernel's runRules runs the checks; without, runSets does, so the browser never loads the registry.
 */
const { RULES, PROFILE_DEFS } = require('./catalogue');
const { hotspotOpen, eventmodelingIssues, slicermIssues } = require('./profile');
const { deprecatedConstructs } = require('./deprecations');

const CHECKS = {
  'hotspot-open': (view) => [...hotspotOpen(view.model), ...eventmodelingIssues(view.model), ...deprecatedConstructs(view.model)],
  'rejection-uncovered': (view) => slicermIssues(view.model),
};

const HOST = {
  namespace: 'eventline',
  rules: RULES.map((r) => ({ id: r.id, severity: r.severity, category: r.category, title: r.title, why: r.why, fix: r.fix, profile: r.profile, tier: r.tier, ...(CHECKS[r.id] ? { check: CHECKS[r.id] } : {}) })),
  profiles: PROFILE_DEFS,
};

const EMPTY = Object.freeze({ namespace: 'eventline', elements: Object.freeze({}), statements: Object.freeze([]) });
/* eventline requires no namespace, so its rules read only their own (empty) overlay. */
const overlay = () => EMPTY;

/**
 * Runs the host checks the resolved profiles turn on, on the plain model: the kernel's runRules without the registry or the
 * read-only view. A check that throws is the kernel's rule-failed finding, and the other checks still run.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(R) plus the active checks, R = catalogue rules (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 derived by reading the code; target <= 8
 * - Branch Coverage: 100% derived; target >= 90%
 * - CRAP Score: 4.0 derived; threshold <= 10
 * - Caching: none
 */
function runSets(model, profiles) {
  const found = [];
  const failed = [];
  for (const r of HOST.rules) {
    if (!r.check || !profiles.active('eventline', r.id)) continue;
    try {
      found.push(...r.check({ namespace: 'eventline', model, overlay }));
    } catch (err) {
      failed.push({ severity: 'error', rule: 'rule-failed', namespace: 'kernel', tier: 'invariant', message: `Rule eventline.${r.id} failed: ${err && err.message}`, line: null, endLine: null, subject: null, category: null, cause: 'thrown' });
    }
  }
  return { found, failed };
}

module.exports = { HOST, runSets };
