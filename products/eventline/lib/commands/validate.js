'use strict';

const { check, PROFILES } = require('../rules');

/**
 * Gives every finding source in its file's own numbering (#159), null without a line; sidecar and fact-twice findings already have it.
 * Then, for a folder of several .dsl files, the file and the file's line, as before #159.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(f log F) where f = findings, F = files (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 2.0 measured; threshold <= 15
 * - Largest nested function: CC 3 measured (branch cov 75%, CRAP 3.1), `at`
 * - Caching: none
 */
function locate(issues, loaded) {
  const at = (i) => (Number.isInteger(i.line) ? loaded.sources.locate('model', i.line, Number.isInteger(i.endLine) ? i.endLine : i.line) : null);
  const out = issues.map((i) => ({ ...i, source: i.source || at(i) }));
  if (loaded.files.length < 2) return out;
  return out.map((i) => (Number.isInteger(i.line) ? { ...i, ...(({ file, line }) => ({ file, line }))(loaded.locate(i.line)) } : i));
}

/* Whether the model came from more than one file, sidecars counted (#159), so the text output names files. */
const manyFiles = (model, opts) => {
  const record = opts.extensions && opts.extensions.length ? require('../rules/extensions').filesOf(model) : null;
  return opts.loaded.files.length + (record ? record.sidecars.length : 0) > 1;
};

module.exports = {
  check,
  /**
   * Runs check() and prints the findings.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(check + f) where f = findings (derived by reading the code)
   * - Cyclomatic Complexity (CC): 7 measured; target <= 12
   * - Branch Coverage: 57.1% measured; target >= 80%
   * - CRAP Score: 10.9 measured; threshold <= 15
   * - Caching: none
   */
  run(model, opts) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    let issues;
    try {
      issues = check(model, { profiles: [].concat(opts.profile || []), extensions: opts.extensions });
    } catch (err) {
      console.error(`error: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    const many = opts.loaded ? manyFiles(model, opts) : false;
    if (opts.loaded) issues = locate(issues, opts.loaded);
    if (issues.some((i) => i.severity === 'error' && !i.accepted)) process.exitCode = 1; // every format, json too (#177)
    if (opts.format === 'json') { console.log(fmt.json(issues)); return; }
    if (issues.length === 0) { console.log('validate: 0 issues found\n'); return; }
    console.log(`validate: ${issues.length} issue(s)\n`);
    console.log(fmt.formatOutput('issues', issues.map(({ severity, rule, namespace, message, line, source, accepted }) => ({ severity: accepted ? 'accepted' : severity, rule: namespace === 'eventline' ? rule : `${namespace}.${rule}`, message: accepted ? `${message} (accepted: ${accepted.reason})` : message, line: many && source ? `${source.file}:${source.line}` : line })), ['severity', 'rule', 'message', 'line']));
  },
  PROFILES,
};
