'use strict';

/* Measures cyclomatic complexity, branch coverage and CRAP for every function, so the budget blocks
 * in PERFORMANCE-STANDARDS.md come from one tool. CC is ESLint 9's complexity rule, run through npx
 * (no dependency); branch coverage is V8 block coverage over npm test, attributed to the innermost
 * function by source range.
 *
 * Run: node scripts/measure.js <package> [paths...] [--all] [--json] [--max-cc N] [--max-crap N] [--no-coverage]
 *   package       the package folder, such as products/archline; its package.json "measure" field gives
 *                 the default paths, the tier of each path prefix (first match wins, else P2) and the
 *                 functions allowed over --max-crap, each { "crap": the one-decimal CRAP allowed, "why": what removes it }
 *   paths         files or folders to measure, relative to the package
 *   --all         list every function, not only those over their tier's limits
 *   --json        print JSON instead of a table
 *   --max-cc N    exit 1 when any function has a CC above N
 *   --max-crap N  exit 1 when a function not on the allow list has a CRAP above N, or above the value its entry records
 *   --max-crap tier  the same with each function's tier limit (P0 10, P1 15, P2 25), compared at one decimal
 *   --no-coverage skip the test run; CRAP is then reported as if uncovered code were covered
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ESLINT = 'eslint@9';

/* Tier limits, from the "Change risk (CRAP)" table. */
const LIMITS = {
  P0: { cc: 8, cov: 0.9, crap: 10 },
  P1: { cc: 12, cov: 0.8, crap: 15 },
  P2: { cc: 15, cov: 0.7, crap: 25 },
};

/**
 * The tier a source file is held to: the first prefix in the package's tiers it matches, else P2.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(t) where t = tier prefixes
 * - Cyclomatic Complexity (CC): 3, plus 1 in its callback counted by hand; target <= 15
 * - Branch Coverage: 66.7% (2 of 3) from node --test lcov; target >= 70%, below target (the no-match fallback has no test)
 * - CRAP Score: 3.3 from those; threshold <= 25
 * - Caching: none
 */
function tierOf(file, tiers) {
  return Object.entries(tiers).find(([prefix]) => file.startsWith(prefix))?.[1] ?? 'P2';
}

/**
 * A package folder and its "measure" settings: root, source type, default paths, tiers and allowed offenders.
 * The allow list must be an object of { crap, why } entries; anything else is an error naming the entry.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(1) plus reading package.json
 * - Cyclomatic Complexity (CC): 15 measured; target <= 15
 * - Branch Coverage: 94.4% measured; target >= 70%
 * - CRAP Score: 15.0 measured; threshold <= 25
 * - Caching: none
 */
function packageOf(dir) {
  const root = path.resolve(dir);
  const json = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const m = json.measure || {};
  const allow = m.allow ?? {};
  if (typeof allow !== 'object' || Array.isArray(allow)) throw new Error(`${dir}: measure.allow must be an object`);
  for (const [key, e] of Object.entries(allow)) {
    if (!e || typeof e !== 'object' || Array.isArray(e) || !Number.isFinite(e.crap) || typeof e.why !== 'string' || !e.why) throw new Error(`${key}: an allow entry must be { "crap": <number>, "why": <text> }`);
  }
  return { root, type: json.type === 'module' ? 'module' : 'commonjs', paths: m.paths || ['.'], tiers: m.tiers || {}, allow };
}

const crap = (cc, cov) => cc * cc * (1 - cov) ** 3 + cc;

/**
 * A function's own name: its id, or the variable, property or member it is assigned to; '' when it has none.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 10 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 10.0 measured; threshold <= 25
 * - Caching: none
 */
function ownName(node) {
  const p = node.parent;
  if (node.id) return node.id.name;
  if (p.type === 'VariableDeclarator' && p.id.type === 'Identifier') return p.id.name;
  if ((p.type === 'Property' || p.type === 'MethodDefinition') && p.key.type === 'Identifier') return p.key.name;
  if (p.type === 'AssignmentExpression' && p.left.type === 'MemberExpression' && p.left.property.type === 'Identifier') return p.left.property.name;
  return '';
}

/**
 * The reported name: the function's own, else "(anonymous in <name>)" after its nearest enclosing function with a name,
 * so it does not change when lines move; '' when there is none. It runs inside ESLint, so it is copied into the config as source.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(d) where d = nesting depth
 * - Cyclomatic Complexity (CC): 5 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
function nameOf(node) {
  const own = ownName(node);
  if (own) return own;
  for (let a = node.parent; a; a = a.parent) {
    const n = /Function/.test(a.type) ? ownName(a) : '';
    if (n) return `(anonymous in ${n})`;
  }
  return '';
}

/**
 * The ESLint flat config: the complexity rule, plus a rule that reports each function's range and
 * name at the same place the complexity rule reports it (the function head), so the two can be joined.
 * A .js file parses as the package's source type.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 0% from node --test lcov; target >= 70%, below target (it spawns ESLint or the tests, which npm test does not)
 * - CRAP Score: 2.0 from those; threshold <= 25
 * - Caching: none
 */
const config = (type) => `
const head = (node, sc) => {
  const p = node.parent;
  if (p.type === 'Property' || p.type === 'MethodDefinition' || p.type === 'PropertyDefinition') return p.loc.start;
  if (node.type === 'ArrowFunctionExpression') return sc.getTokenBefore(node.body, (t) => t.value === '=>').loc.start;
  return node.loc.start;
};
${ownName}
${nameOf}
const fn = (ctx) => (node) => {
  const at = head(node, ctx.sourceCode);
  ctx.report({ loc: { start: at, end: at }, message: JSON.stringify({ range: node.range, name: nameOf(node) }) });
};
module.exports = [{
  files: ['**/*.js'],
  languageOptions: { ecmaVersion: 'latest', sourceType: '${type}' },
}, {
  files: ['**/*.mjs'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
}, {
  files: ['**/*.cjs'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs' },
}, {
  files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
  plugins: { measure: { rules: { functions: { create: (ctx) => ({ FunctionDeclaration: fn(ctx), FunctionExpression: fn(ctx), ArrowFunctionExpression: fn(ctx) }) } } } },
  rules: { complexity: ['warn', 0], 'measure/functions': 'warn' },
}];
`;

/**
 * Every function in the package's files, with its range, name and CC, from ESLint.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s, plus the npx download on a cold cache)
 * - Complexity: O(F) where F = functions, after one ESLint run
 * - Cyclomatic Complexity (CC): 2, plus 1 in each callback counted by hand; target <= 15
 * - Branch Coverage: 0% from node --test lcov; target >= 70%, below target (it spawns ESLint or the tests, which npm test does not)
 * - CRAP Score: 6.0 from those; threshold <= 25
 * - Caching: none
 */
function functions(pkg, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'productline-measure-'));
  try {
    const file = path.join(dir, 'eslint.config.cjs');
    fs.writeFileSync(file, config(pkg.type));
    // shortcut: one shell command line so npx.cmd runs on Windows; Windows caps it at 8191 characters, so pass folders if a package outgrows that.
    const run = spawnSync(['npx', '-y', ESLINT, '-c', file, '--format', 'json', ...files].map((a) => `"${a}"`).join(' '), { cwd: pkg.root, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (!run.stdout) throw new Error(`ESLint did not run: ${run.stderr}`);
    return JSON.parse(run.stdout).flatMap((result) => joinMessages(path.relative(pkg.root, result.filePath).split(path.sep).join('/'), result.messages));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Joins the range messages and the complexity messages of one file by where they are reported,
 * and gives a name used more than once in the file an ordinal in source order on every use.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(m) where m = messages
 * - Cyclomatic Complexity (CC): 10 measured; target <= 15
 * - Branch Coverage: 92.9% measured; target >= 70%
 * - CRAP Score: 10.0 measured; threshold <= 25
 * - Caching: none
 */
function joinMessages(file, messages) {
  const cc = new Map();
  for (const m of messages) {
    if (m.fatal) throw new Error(`${file}:${m.line}: ${m.message}`);
    if (m.ruleId === 'complexity') cc.set(`${m.line}:${m.column}`, +/complexity of (\d+)/.exec(m.message)[1]);
  }
  const out = messages.filter((m) => m.ruleId === 'measure/functions').map((m) => {
    const { range, name } = JSON.parse(m.message);
    return { file, line: m.line, name: name || `(anonymous, line ${m.line})`, start: range[0], end: range[1], cc: cc.get(`${m.line}:${m.column}`) };
  });
  const lost = out.find((f) => f.cc === undefined);
  if (lost) throw new Error(`${file}:${lost.line}: no complexity reported for ${lost.name}; the head locations no longer match ESLint's`);
  // A name used more than once in the file gets an ordinal in source order on every use, so each allow key names one function.
  const uses = new Map();
  for (const f of out) uses.set(f.name, (uses.get(f.name) || 0) + 1);
  const seen = new Map();
  for (const f of [...out].sort((a, b) => a.start - b.start)) {
    if (uses.get(f.name) < 2) continue;
    seen.set(f.name, (seen.get(f.name) || 0) + 1);
    f.name = `${f.name} #${seen.get(f.name)}`;
  }
  return out;
}

/**
 * Runs the package's npm test with V8 coverage on and returns the raw coverage results of every process.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the length of npm test)
 * - Complexity: O(processes · scripts)
 * - Cyclomatic Complexity (CC): 2 counted by hand, plus 1 in its callback; target <= 15
 * - Branch Coverage: 0% from node --test lcov; target >= 70%, below target (it spawns ESLint or the tests, which npm test does not)
 * - CRAP Score: 6.0 from those; threshold <= 25
 * - Caching: none
 */
function coverageRuns(root) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'productline-coverage-'));
  try {
    const run = spawnSync('npm test', { cwd: root, shell: true, env: { ...process.env, NODE_V8_COVERAGE: dir }, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (run.status !== 0) throw new Error(`npm test failed, so coverage would be wrong:\n${run.stdout.slice(-2000)}`);
    return fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).result);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Branch coverage of each function: of its own V8 range and the V8 blocks whose innermost function it is, the share that ran (as c8 counts them).
 * A block's count in one process is the count of the innermost range around it there, because V8 leaves
 * out a block that ran as often as its parent; across processes the highest count wins.
 * A function that never ran is 0%, as is every function in a file no process loaded; one that ran and has no blocks is 100%.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(F) plus O(P · R · log R + B · (P · R + F)) per file, where P = processes, R = ranges, B = blocks, F = functions
 * - Cyclomatic Complexity (CC): 15 measured; target <= 15
 * - Branch Coverage: 76.9% (10 of 13) from node --test --experimental-test-coverage --test-reporter=lcov; target >= 70%
 * - CRAP Score: 17.8 from those; threshold <= 25
 * - Caching: none
 */
function attribute(fns, runs, fileOf) {
  const byFile = new Map();
  for (const result of runs) {
    for (const script of result) {
      const file = fileOf(script.url);
      if (!file) continue;
      const ranges = script.functions.flatMap((f) => f.ranges.map((r, i) => ({ ...r, fn: i === 0 })));
      if (!byFile.has(file)) byFile.set(file, []);
      byFile.get(file).push(ranges);
    }
  }
  const out = new Map(fns.map((f) => [f, 0]));
  for (const [file, processes] of byFile) {
    const mine = fns.filter((f) => f.file === file);
    const blocks = new Map();
    for (const ranges of processes) for (const r of ranges) if (!r.fn) blocks.set(`${r.startOffset}:${r.endOffset}`, r);
    const countIn = (ranges, start, end) => {
      let best = null;
      for (const r of ranges) if (r.startOffset <= start && r.endOffset >= end && (!best || r.endOffset - r.startOffset < best.endOffset - best.startOffset)) best = r;
      return best ? best.count : 0;
    };
    const innermost = (start, end) => mine.reduce((best, f) => (f.start <= start && f.end >= end && (!best || f.end - f.start < best.end - best.start) ? f : best), null);
    /* V8 starts a function at its name or keyword and ESLint at its parameters, so they are joined by end offset, nearest start. */
    const ownRange = (rs, f) => rs.filter((r) => r.fn && r.endOffset === f.end).sort((a, b) => Math.abs(a.startOffset - f.start) - Math.abs(b.startOffset - f.start))[0];
    /* A function V8 lists ran if any listing counts a call; one V8 never lists ran if the code around it did. */
    const ran = (f) => {
      const owns = processes.map((rs) => ownRange(rs, f)).filter(Boolean);
      return owns.length ? owns.some((r) => r.count > 0) : processes.some((rs) => countIn(rs, f.start, f.end) > 0);
    };
    /* As in c8, the function's own range is one branch and each block inside it another. */
    const tally = new Map(mine.map((f) => {
      const did = ran(f);
      const own = processes.some((rs) => ownRange(rs, f)) ? 1 : 0;
      return [f, { ran: did, total: own, covered: did ? own : 0 }];
    }));
    for (const b of blocks.values()) {
      const f = innermost(b.startOffset, b.endOffset);
      if (!f) continue;
      const t = tally.get(f);
      t.total++;
      if (processes.some((rs) => countIn(rs, b.startOffset, b.endOffset) > 0)) t.covered++;
    }
    for (const [f, t] of tally) out.set(f, !t.ran ? 0 : t.total ? t.covered / t.total : 1);
  }
  return out;
}

/**
 * The .js files under the given paths, relative to the package root; node_modules and vendored copies are not the package's code.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(f) where f = entries under the paths
 * - Cyclomatic Complexity (CC): 1, plus 3 in walk and 1 in each other callback counted by hand; target <= 15
 * - Branch Coverage: 100% (10 of 10) from node --test lcov; target >= 70%
 * - CRAP Score: 1.0 from those; threshold <= 25
 * - Caching: none
 */
function listFiles(root, paths) {
  const skip = new Set(['node_modules', 'vendor']);
  const walk = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((f) => !skip.has(f)).flatMap((f) => walk(path.join(p, f))) : /\.(c|m)?js$/.test(p) ? [p] : []);
  return paths.flatMap((p) => walk(path.resolve(root, p))).map((f) => path.relative(root, f).split(path.sep).join('/'));
}

/**
 * The command line: the package, paths, flags, --max-cc N and --max-crap N.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(a) where a = arguments
 * - Cyclomatic Complexity (CC): 6 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 6.0 measured; threshold <= 25
 * - Caching: none
 */
function parseArgs(argv) {
  const valueAt = new Set(['--max-cc', '--max-crap'].map((f) => argv.indexOf(f) + 1).filter((i) => i > 0));
  const value = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : null);
  const [pkg, ...paths] = argv.filter((a, i) => !a.startsWith('--') && !valueAt.has(i));
  if (!pkg) throw new Error('usage: node scripts/measure.js <package> [paths...] [--all] [--json] [--max-cc N] [--max-crap N|tier] [--no-coverage]');
  const maxCrap = value('--max-crap') === 'tier' ? 'tier' : value('--max-crap') === null ? null : +value('--max-crap');
  if (Number.isNaN(maxCrap)) throw new Error('--max-crap takes a number or tier');
  const maxCc = value('--max-cc');
  return { pkg, paths, all: argv.includes('--all'), json: argv.includes('--json'), coverage: !argv.includes('--no-coverage'), maxCc: maxCc === null ? null : +maxCc, maxCrap };
}

/**
 * A package-relative path for a coverage URL, or null for a script outside the package.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 counted by hand; target <= 15
 * - Branch Coverage: 83.3% (5 of 6) from node --test lcov; target >= 70%
 * - CRAP Score: 4.1 from those; threshold <= 25
 * - Caching: none
 */
function fileOf(url, root) {
  if (!url.startsWith('file://')) return null;
  let file;
  try { file = require('url').fileURLToPath(url); } catch { return null; } // not a local path on this OS, e.g. file:///x on Windows
  const rel = path.relative(root, file).split(path.sep).join('/');
  return rel.startsWith('..') ? null : rel;
}

/**
 * One row per function with its tier, CC, branch coverage and CRAP, worst CRAP first.
 * A function with no coverage measured, which happens only with --no-coverage, is scored as covered and shows "not measured".
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(F log F) where F = functions
 * - Cyclomatic Complexity (CC): 1 counted by hand, plus 5 in its row callback; target <= 15
 * - Branch Coverage: 90% (9 of 10) from node --test lcov; target >= 70%
 * - CRAP Score: 1.0 from those; threshold <= 25
 * - Caching: none
 */
function rowsOf(fns, cov, tiers) {
  return fns.map((f) => {
    const measured = cov.has(f);
    const c = measured ? cov.get(f) : 1;
    const tier = tierOf(f.file, tiers);
    const limit = LIMITS[tier];
    const score = crap(f.cc, c);
    return { file: f.file, line: f.line, name: f.name, tier, cc: f.cc, cov: measured ? Math.round(c * 1000) / 10 : null, crap: Math.round(score * 10) / 10, score, over: f.cc > limit.cc || score > limit.crap || c < limit.cov };
  }).sort((a, b) => b.crap - a.crap || b.cc - a.cc);
}

/* The rows as a Markdown table with a one-line summary. */
function table(rows, shown) {
  const cell = (r) => `| \`${r.name}\` | \`${r.file}:${r.line}\` | ${r.tier} | ${r.cc} | ${r.cov === null ? 'not measured' : `${r.cov}%`} | ${r.crap} |`;
  return ['| Function | File | Tier | CC | Branch cov | CRAP |', '|---|---|---|---|---|---|', ...shown.map(cell), '', `${rows.length} functions, ${rows.filter((r) => r.over).length} over their tier's limits, highest CC ${Math.max(0, ...rows.map((r) => r.cc))}.`].join('\n');
}

/**
 * What to print, the errors, the notes and the exit code, for rows already measured.
 * A function over --max-crap (a number, compared exactly, or each tier's limit at one decimal) is an error unless allow names it
 * ("file name": { crap, why }) and its one-decimal CRAP is at or under crap; an allowed one is a note, and so are an entry
 * that can be lowered, one no longer over its limit and one that matches no function.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(F + A) where F = functions, A = allowances
 * - Cyclomatic Complexity (CC): 7 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 7.0 measured; threshold <= 25
 * - Caching: none
 */
function report(rows, args, allow) {
  const shown = args.all ? rows : rows.filter((r) => r.over);
  const tierMode = args.maxCrap === 'tier';
  const limitOf = (r) => (tierMode ? LIMITS[r.tier].crap : args.maxCrap);
  const limitText = (r) => (tierMode ? `the ${r.tier} limit ${limitOf(r)}` : `${args.maxCrap}`);
  const tooComplex = args.maxCc === null ? [] : rows.filter((r) => r.cc > args.maxCc);
  // A number is compared exactly, so 30.01 is over 30; a tier at one decimal, as the table and the recorded values show it.
  const risky = args.maxCrap === null ? [] : rows.filter((r) => (tierMode ? r.crap : r.score) > limitOf(r));
  const keyOf = (r) => `${r.file} ${r.name}`;
  const entry = (r) => allow[keyOf(r)];
  const allowed = risky.filter((r) => entry(r) && r.crap <= entry(r).crap);
  const worse = risky.filter((r) => entry(r) && r.crap > entry(r).crap);
  const stale = args.maxCrap === null ? [] : Object.keys(allow).filter((k) => !risky.some((r) => keyOf(r) === k));
  const errors = [
    ...tooComplex.map((r) => `${r.file}:${r.line} ${r.name} has CC ${r.cc}, over ${args.maxCc}`),
    ...risky.filter((r) => !entry(r)).map((r) => `${r.file}:${r.line} ${r.name} has CRAP ${r.crap}, over ${limitText(r)}`),
    ...worse.map((r) => `${r.file}:${r.line} ${r.name} has CRAP ${r.crap}, over its recorded ${entry(r).crap}`),
  ];
  const notes = [
    ...allowed.flatMap((r) => [
      `${r.file}:${r.line} ${r.name} has CRAP ${r.crap}, over ${limitText(r)}, allowed: ${entry(r).why}`,
      ...(r.crap < entry(r).crap ? [`${r.file}:${r.line} ${r.name} measured ${r.crap}, recorded ${entry(r).crap}: lower the entry`] : []),
    ]),
    ...stale.map((k) => {
      const r = rows.find((row) => keyOf(row) === k);
      return r ? `${r.file}:${r.line} ${r.name} is allowed but no longer over ${limitText(r)}: remove it from the allow list` : `${k} is allowed but matches no function: remove it from the allow list`;
    }),
  ];
  return { out: args.json ? JSON.stringify(shown, null, 2) : table(rows, shown), errors, notes, code: errors.length ? 1 : 0 };
}

/**
 * Runs ESLint and, unless told not to, the package's tests.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the length of npm test)
 * - Complexity: O(F) after ESLint and the tests
 * - Cyclomatic Complexity (CC): 3, plus 1 in its callback counted by hand; target <= 15
 * - Branch Coverage: 0% from node --test lcov; target >= 70%, below target (it spawns ESLint or the tests, which npm test does not)
 * - CRAP Score: 12.0 from those; threshold <= 25
 * - Caching: none
 */
function measure(pkg, args) {
  const fns = functions(pkg, listFiles(pkg.root, args.paths.length ? args.paths : pkg.paths));
  return rowsOf(fns, args.coverage ? attribute(fns, coverageRuns(pkg.root), (url) => fileOf(url, pkg.root)) : new Map(), pkg.tiers);
}

/**
 * Measures, prints the table and the notes, and returns the exit code.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (the length of npm test)
 * - Complexity: O(F)
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 15
 * - Branch Coverage: 0% from node --test lcov; target >= 70%, below target (it spawns ESLint or the tests, which npm test does not)
 * - CRAP Score: 12.0 from those; threshold <= 25
 * - Caching: none
 */
function main(argv) {
  const args = parseArgs(argv);
  const pkg = packageOf(args.pkg);
  const r = report(measure(pkg, args), args, pkg.allow);
  console.log(r.out);
  for (const n of r.notes) console.log(n);
  for (const e of r.errors) console.error(e);
  return r.code;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { packageOf, tierOf, crap, nameOf, joinMessages, attribute, parseArgs, fileOf, rowsOf, table, listFiles, report, LIMITS };
