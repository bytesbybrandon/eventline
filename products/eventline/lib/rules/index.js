'use strict';

const Model = require('../model');
const { RULES, BY_ID, CATEGORIES, PROFILES } = require('./catalogue');
const { listOf, resolve } = require('./profiles');
const { runSets } = require('./host');
const { acceptRule, canAccept } = require('@productline/kernel/diagnostics');
const { coreIssues } = require('./core');
const { flowIssues } = require('./flows');
const { annotationIssues } = require('./annotations');
const { scheduleIssues, scenarioStepIssues, hotspotIssues, acceptIssues, sliceOf } = require('./profile');

const DOCS = 'https://bytesbybrandon.github.io/eventline/docs/rules/#';

/* The statements of a model, with where each begins and ends, so a finding can say what it is about. */
/**
 * Statements with their line ranges, for attributing findings.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(S) where S = statements, workers included (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
function statements(model) {
  const list = [];
  const add = (kind, name, s, slice) => list.push({ kind, name, line: s.line, endLine: s.endLine || s.line, slice: slice || null });
  for (const c of model.commands) add('command', c.name, c, sliceOf(c.annotations));
  for (const v of model.views) add('view', v.name, v, sliceOf(v.annotations));
  for (const p of model.policies) add('policy', Model.policyName(p), p, sliceOf(p.annotations));
  for (const b of model.boundaries) add('boundary', b.name, b);
  for (const c of model.contexts) add('context', c.name, c);
  for (const a of model.actors) add('actor', a.name, a);
  for (const w of model.workers) add('worker', w.name, w);
  for (const f of model.flows) add('flow', f.name, f);
  return list.filter((s) => Number.isInteger(s.line));
}

/**
 * Adds catalogue metadata, the resolved severity, the namespace and tier (#160) and the enclosing statement to one finding.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(S log S) per finding where S = statements (filters and sorts all statements); O(f·S log S) per check, f = findings; budget O(log S) per finding (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 derived by reading the code (a carried subject, #161); target <= 8
 * - Branch Coverage: 92.9% measured on 1.22; target >= 90%
 * - CRAP Score: 8.0 derived; threshold <= 10
 * - Caching: none
 */
function enrich(found, list, profiles) {
  const meta = BY_ID.get(found.rule);
  if (!meta) throw new Error(`Rule "${found.rule}" is not in the catalogue (lib/rules/catalogue.js)`);
  const line = Number.isInteger(found.line) ? found.line : null;
  // a finding may carry its subject: deprecated-construct on the system block, which no statement holds (#161)
  const subject = found.subject || subjectAt(line, list);
  return {
    severity: profiles.severity('eventline', found.rule),
    rule: found.rule,
    category: meta.category,
    profile: meta.profile,
    message: found.message,
    line: found.line,
    endLine: subject && line === subject.line ? subject.endLine : line,
    subject: subject ? { kind: subject.kind, name: subject.name, line: subject.line, endLine: subject.endLine } : null,
    slice: subject ? subject.slice : null,
    docs: DOCS + found.rule,
    namespace: 'eventline',
    tier: 'core',
  };
}

/**
 * The innermost statement that holds a line, or null.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(S log S) where S = statements (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
function subjectAt(line, list) {
  const inside = line === null ? [] : list.filter((s) => line >= s.line && line <= s.endLine).sort((a, b) => (a.endLine - a.line) - (b.endLine - b.line));
  return inside[0] || null;
}

/**
 * A kernel or extension finding (#157): its own rule, namespace and tier, eventline's subject, no catalogue fields.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(S log S) where S = statements, through subjectAt (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 75% measured; target >= 90%, under target
 * - CRAP Score: 4.3 measured; threshold <= 10
 * - Caching: none
 */
function extensionFinding(f, list) {
  const subject = subjectAt(f.line, list);
  return { ...f, endLine: subject && f.line === subject.line ? subject.endLine : f.line, subject: subject ? { kind: subject.kind, name: subject.name, line: subject.line, endLine: subject.endLine } : null };
}

/**
 * A loaded extension rule's finding (#160) in eventline's shape: its rule's category and profile, the enclosing statement, no docs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 by location in lib/rules/ (it runs only when extensions are given; the browser never runs it)
 * - Complexity: O(S log S) where S = statements, through subjectAt (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 derived by reading the code; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 derived; threshold <= 10
 * - Caching: none
 */
function ruleFinding(f, list) {
  const line = Number.isInteger(f.line) ? f.line : null;
  const subject = subjectAt(line, list);
  return {
    severity: f.severity,
    rule: f.rule,
    category: f.category,
    profile: f.profile,
    message: f.message,
    line,
    endLine: subject && line === subject.line ? subject.endLine : line,
    subject: subject ? { kind: subject.kind, name: subject.name, line: subject.line, endLine: subject.endLine } : null,
    slice: subject ? subject.slice : null,
    namespace: f.namespace,
    tier: f.tier,
  };
}

/* A finding on a statement that carries @accept for its rule stays in the list, marked with the reason. Severity does not change. */
/**
 * Marks findings covered by @accept and reports unused accepts.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(S + f + u·S) where S = statements, f = findings, u = unused accepts (derived by reading the code)
 * - Cyclomatic Complexity (CC): 18 derived by reading the code (namespaced references, #160); target <= 8, over budget
 * - Branch Coverage: 80% measured on 1.22; target >= 90%, under target
 * - CRAP Score: at least 18.0 derived; threshold <= 10, over budget
 * - Caching: none
 */
function accepted(model, issues, list, rule, loaded) {
  const marks = new Map();
  for (const x of [...model.commands, ...model.views, ...model.policies, ...model.boundaries, ...model.workers]) {
    const refs = [];
    for (const a of [].concat((x.annotations && x.annotations.accept) || [])) {
      const ref = a && typeof a === 'object' && String(a.reason || '').trim() ? acceptRule(a.rule) : null;
      const known = ref && loaded.has(ref.namespace) && rule(ref.namespace, ref.rule);
      if (known && canAccept(known)) refs.push({ ...ref, reason: a.reason, name: ref.namespace === 'eventline' ? ref.rule : `${ref.namespace}.${ref.rule}` });
    }
    if (refs.length) marks.set(x.line, refs);
  }
  const used = new Set();
  for (const i of issues) {
    const hit = i.subject && (marks.get(i.subject.line) || []).find((a) => a.rule === i.rule && a.namespace === i.namespace);
    if (hit) { i.accepted = { reason: hit.reason }; used.add(`${i.subject.line}:${hit.name}`); }
  }
  for (const [line, refs] of marks) for (const a of refs) {
    if (used.has(`${line}:${a.name}`)) continue;
    const s = list.find((x) => x.line === line);
    const meta = BY_ID.get('accept-unused');
    issues.push({ severity: meta.severity, rule: 'accept-unused', category: meta.category, profile: meta.profile, message: `The @accept of ${a.name} on "${s ? s.name : 'this statement'}" accepts nothing: that rule reports nothing there`, line, endLine: s ? s.endLine : line, subject: s ? { kind: s.kind, name: s.name, line: s.line, endLine: s.endLine } : null, slice: s ? s.slice : null, docs: DOCS + 'accept-unused', namespace: 'eventline', tier: 'core' });
  }
  return issues;
}

/* A rule of eventline's catalogue, when no extension is loaded. */
const eventlineRule = (ns, id) => (ns === 'eventline' ? BY_ID.get(id) : undefined);
const ONLY_EVENTLINE = new Set(['eventline']);

/*
 * What is wrong with a model. opts.profile names one profile, opts.profiles a list applied in order, later entries winning (#160);
 * a bare name means eventline:<name>. eventline's are core (default), workshop, eventmodeling and slicerm.
 * Every finding says what kind of problem it is, which namespace and tier its rule has, which statement it belongs to, and where that statement ends.
 * opts.extensions, a list of @productline/kernel extension definitions, loads their annotations, blocks, sidecars, rules and profiles (#157 to #160); Node only.
 */
/**
 * Runs every rule the resolved profiles turn on and returns the findings.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(model size + f·S log S + L) where c = commands, v = read models, p = policies, e = distinct events, f = findings, S = statements, L = linkIssues cost (it builds only the diagrams an @link names, see lib/diagram/links.js); profiles resolve once per list (cached); budget O(model size) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 9 derived by reading the code (the rule sets run through runSets or the kernel, #161); target <= 8, over budget
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 9.0 derived; threshold <= 10
 * - Caching: resolved profiles per list (lib/rules/profiles.js)
 */
function check(model, opts = {}) {
  const names = listOf(opts);
  // Required here, not at the top, so the pure entry never loads the kernel's registry; the browser bundle holds a stub (#157).
  const ext = opts.extensions && opts.extensions.length ? require('./extensions').run(model, opts.extensions, names) : null;
  const profiles = ext ? ext.profiles : resolve(names);
  const rule = ext ? ext.rule : eventlineRule;
  const loaded = ext ? new Set(['eventline', ...ext.loaded]) : ONLY_EVENTLINE;
  // eventline's rule sets (#161): the kernel ran them with the extensions' rules, or runSets runs them here without the registry
  const sets = ext ? ext.sets : runSets(model, profiles);
  const found = [...coreIssues(model), ...flowIssues(model), ...scheduleIssues(model), ...scenarioStepIssues(model), ...hotspotIssues(model), ...acceptIssues(model, rule, loaded), ...annotationIssues(model, ext && ext.loaded), ...sets.found];
  const list = statements(model);
  const issues = found.map((f) => enrich(f, list, profiles));
  if (ext) for (const f of ext.ruleFindings) issues.push(ruleFinding(f, list));
  const out = accepted(model, issues, list, rule, loaded);
  if (ext) for (const f of ext.findings) out.push(extensionFinding(f, list)); // invariants, after accepted(): nothing accepts them
  out.push(...sets.failed); // a set check that threw, where the kernel path puts it
  return out;
}

module.exports = { check, RULES, CATEGORIES, PROFILES, enrich, statements }; // enrich and statements for tests (#161); lib/index.js does not export them
