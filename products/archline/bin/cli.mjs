// archline-axi (spec 013): the composition root of the CLI. It reads an eventline model and its .arch sidecar, gates the
// text with parseArch and the model's names, and prints archline's view of them through the exports of src/index.js.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import {
  createArchline, systemClock, uuidv7Ids, MODES, DOC_VERSION, importEventlineDsl, parseArch, archReferences, DEFAULT_ARCH,
  decodeDocument, encodeDocument, project, metrics, RULES, unexpectedError,
} from '../src/index.js';
import Formatter, { scalar } from './output.mjs';

// createRequire(...)('...') on one line, so test/dependencies.test.js sees both packages.
const { parse } = createRequire(import.meta.url)('eventline-axi/parser');
const { load } = createRequire(import.meta.url)('eventline-axi/node');

const FORMATS = ['toon', 'json', 'text'];
const COMMON = { format: { type: 'string', short: 'f', default: 'toon' }, help: { type: 'boolean', short: 'h' } };
const FLAG_HELP = { format: '-f, --format <toon|json|text>', help: '-h, --help', mode: `--mode <${MODES.join('|')}>`, out: '-o, --out <file>' };
// Each command: its options beyond COMMON, its positionals, and what it does.
const COMMANDS = {
  draft: { options: { mode: { type: 'string', default: 'eda' } }, args: ['model'], does: 'print the starting .arch text' },
  check: { args: ['model'], does: 'print the findings of the .arch text; exit 1 on an error' },
  graph: { args: ['model'], does: 'print the nodes and edges' },
  metrics: { args: ['model'], does: 'print the headline numbers' },
  rules: { args: [], does: 'print every rule' },
  export: { options: { out: { type: 'string', short: 'o' } }, args: ['model'], does: 'print or write the document archline\'s app opens' },
  help: { args: [], optional: ['command'], does: 'show the commands, or one command\'s flags' },
};
const HOME = { args: [], optional: ['model'], does: 'list the models here, or show one model\'s architecture' };
const NAMES = Object.keys(COMMANDS);

// An exit that carries its code, its message and an optional help block to the one catch in main.
class Exit extends Error {
  constructor(code, message, help = []) { super(message); this.exitCode = code; this.help = help; }
}
const usage = (name, spec) => `archline-axi ${name === 'home' ? '' : `${name} `}${spec.args.map((a) => `<${a}>`).join(' ')}${(spec.optional || []).map((a) => `[<${a}>]`).join(' ')}`.replace(/ +$/, '');
const flagsOf = (spec) => Object.keys({ ...COMMON, ...spec.options }).map((k) => FLAG_HELP[k]).join('; ');
const bad = (message, help) => new Exit(2, message, [help]);

/**
 * Splits argv into the command, its spec and its arguments: the first word that is not a flag or a flag's value decides.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(a) where a = arguments
 * - Cyclomatic Complexity (CC): 8 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 8; threshold <= 15
 * - Caching: none
 */
export function commandOf(argv) {
  const valued = new Set(['-f', '--format', '-o', '--out', '--mode']);
  const at = argv.findIndex((a, i) => !a.startsWith('-') && !valued.has(argv[i - 1]));
  const word = at < 0 ? null : argv[at];
  if (word && NAMES.includes(word)) return { name: word, spec: COMMANDS[word], args: argv.filter((_, i) => i !== at) };
  if (word && !fs.existsSync(word) && !/[\\/]/.test(word) && !word.endsWith('.dsl')) {
    throw bad(`unknown command '${word}'`, `Commands: ${NAMES.join(', ')}`);
  }
  return { name: 'home', spec: HOME, args: argv };
}

/**
 * Parses one command's arguments strictly and checks every value, before any file is read (FR-009, FR-010).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(a) where a = arguments
 * - Cyclomatic Complexity (CC): 11 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 11; threshold <= 15
 * - Caching: none
 */
export function invocation({ name, spec, args }) {
  const flags = `Valid flags for ${name === 'home' ? 'archline-axi <model>' : name}: ${flagsOf(spec)}`;
  let parsed;
  try {
    parsed = parseArgs({ args, options: { ...COMMON, ...spec.options }, allowPositionals: true, strict: true });
  } catch (e) {
    throw bad(parseArgsMessage(e), flags);
  }
  const { values, positionals } = parsed;
  const max = spec.args.length + (spec.optional || []).length;
  if (positionals.length < spec.args.length && !values.help) throw bad(`${name} needs a ${spec.args[positionals.length]}`, `Usage: ${usage(name, spec)}`);
  if (positionals.length > max) throw bad(`unexpected argument '${positionals[max]}'`, `Usage: ${usage(name, spec)}`);
  if (!FORMATS.includes(values.format)) throw bad(`unknown format '${values.format}'`, 'Use -f toon, -f json or -f text');
  if (values.mode !== undefined && !MODES.includes(values.mode)) throw bad(`unknown mode '${values.mode}'`, `Use --mode ${MODES.join(' or --mode ')}`);
  return { name, spec, values, target: positionals[0] ?? null };
}

// parseArgs' own messages name the option in quotes; archline-axi says it in one line of its own (FR-013).
// With strict: true and positionals allowed, these two codes are every ERR_PARSE_ARGS_* error parseArgs throws.
function parseArgsMessage(e) {
  const option = /'([^']+)'/.exec(e.message)?.[1];
  if (e.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION') return `unknown option '${option}'`;
  if (e.code !== 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE') throw e;
  return /does not take an argument/.test(e.message) ? `option '${option}' takes no value` : `option '${option}' needs a value`;
}

/**
 * The model's files and its sidecar, as eventline-axi names them: shop.arch beside shop.dsl, or the one *.arch in a folder.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(F) where F = folder entries
 * - Cyclomatic Complexity (CC): 8 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 8; threshold <= 15
 * - Caching: none
 */
export function filesOf(target) {
  const isDir = statOf(target).isDirectory();
  const dir = isDir ? target : path.dirname(target);
  const visible = (ext) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith(ext) && !e.name.startsWith('.')).map((e) => e.name).sort();
  if (!isDir) {
    const p = path.parse(target);
    const side = path.join(dir, `${p.name}.arch`);
    return { isDir, models: [path.resolve(target)], sidecar: p.base !== `${p.name}.arch` && fs.existsSync(side) && fs.statSync(side).isFile() ? side : null };
  }
  const arches = visible('.arch');
  if (arches.length > 1) throw new Exit(1, `${target} has ${arches.length} .arch files (${arches.join(', ')}); keep one`);
  return { isDir, models: visible('.dsl').map((n) => path.resolve(dir, n)), sidecar: arches[0] ? path.join(dir, arches[0]) : null };
}

function statOf(target) {
  try { return fs.statSync(target); } catch (e) { throw readError(e, target); }
}

// FR-012: a Node system error carries errno or syscall; another ERR_* code is a bug (exit 70).
const systemError = (e) => e?.errno !== undefined || Boolean(e?.syscall);

// FR-012: what a throw while reading the model or the sidecar means.
function readError(e, file) {
  if (typeof e?.line === 'number') return new Exit(1, `parse failed: ${e.message}`);
  if (systemError(e)) return new Exit(74, `cannot read ${e.path ?? file}: ${e.code}`);
  if (/^No \.dsl files in /.test(e?.message)) return new Exit(1, e.message);
  return e;
}

// A sidecar is prepared as eventline-axi prepares one: \r\n becomes \n and trailing line breaks become one.
const prepare = (text) => text.replace(/\r\n/g, '\n').replace(/\n*$/, '\n');

/**
 * Loads the model and its sidecar and gates the text with parseArch and the model's names (FR-016, FR-024).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(model + text): one load, one translation, one parseArch
 * - Cyclomatic Complexity (CC): 6 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 90% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 6; threshold <= 15
 * - Caching: none
 */
export function open(target) {
  const files = filesOf(target);
  let loaded;
  try { loaded = load(target); } catch (e) { throw readError(e, target); }
  const name = path.basename(path.resolve(target));
  const imported = importEventlineDsl(loaded.text, { parse, name });
  if (!imported.ok) throw imported.error.kind === 'BusinessError' ? new Exit(1, imported.error.message) : new Error(imported.error.message);
  let arch = DEFAULT_ARCH;
  if (files.sidecar) {
    try { arch = prepare(fs.readFileSync(files.sidecar, 'utf8')); } catch (e) { throw readError(e, files.sidecar); }
  }
  return { target, name, files, imported: imported.value, arch, checked: parseArch(arch, archReferences(imported.value.draft)) };
}

/**
 * The document of an opened model: refused when the gate fails (exit 1), built through decodeDocument otherwise.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (open a document < 300 ms)
 * - Complexity: O(model): one decodeDocument, which projects
 * - Cyclomatic Complexity (CC): 2 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 2; threshold <= 15
 * - Caching: none
 */
export function documentOf(opened) {
  if (!opened.checked.ok) {
    const first = opened.checked.diagnostics.find((d) => d.severity === 'error');
    throw new Exit(1, `line ${first.source.line}: ${first.message}`, [`Run \`archline-axi check ${opened.target}\` to see every finding`]);
  }
  const facts = { version: DOC_VERSION, arch: opened.arch, source: opened.imported.source, positions: {}, history: [] };
  return valueOf(decodeDocument(JSON.stringify(facts), { parse }));
}

// A result the gate or the validated flags should have made ok; a failed one is a bug (exit 70).
const valueOf = (r) => { if (r.ok) return r.value; throw new Error(r.error.message); };
const count = (ds, severity) => ds.filter((d) => d.severity === severity).length;
const stem = (o) => o.name.replace(/\.dsl$/, '');
const archName = (o) => (o.files.sidecar ? path.basename(o.files.sidecar) : null);
// A TOON list of strings, and a TOON object of plain values.
const block = (name, lines) => [`${name}[${lines.length}]:`, ...lines.map((l) => `  - ${scalar(l)}`)];
const fields = (data) => Object.entries(data).map(([k, v]) => `${k}: ${scalar(v)}`);

/**
 * The home view: the model, its sidecar, the style, the counts and what to run next (FR-015 to FR-017).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(model + text), plus one projection when the gate passes
 * - Cyclomatic Complexity (CC): 10 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 10; threshold <= 15
 * - Caching: none
 */
export function home(o, fmt) {
  const ds = o.checked.diagnostics;
  const f = o.checked.fields;
  const view = o.checked.ok ? project(documentOf(o)) : null;
  const counts = { nodes: view ? view.nodes.length : null, edges: view ? view.edges.length : null, errors: count(ds, 'error'), warnings: count(ds, 'warn'), infos: count(ds, 'info') };
  const style = `${f.mode} ${f.persistence} ${f.topology}`;
  if (fmt.format === 'json') return fmt.json({ model: o.target, arch: archName(o), style, counts, findings: ds });
  const hints = [];
  const sidecar = o.files.isDir ? path.join(o.target, `${stem(o)}.arch`) : `${o.target.replace(/\.dsl$/, '')}.arch`;
  if (!o.files.sidecar) hints.push(`Run \`archline-axi draft ${o.target} > ${sidecar}\` to start the architecture text`);
  if (ds.length) hints.push(`Run \`archline-axi check ${o.target}\` to see the ${ds.length} finding(s)`);
  if (view) {
    hints.push(`Run \`archline-axi graph ${o.target}\` to list nodes and edges`, `Run \`archline-axi metrics ${o.target}\` for the headline numbers`);
    hints.push(`Run \`archline-axi export ${o.target} -o ${stem(o)}.json\` to open it in archline's app`);
  }
  const head = { description: 'Architecture from an eventline model', model: o.target, arch: archName(o) ?? '(none, using the default)', style };
  return [...fields(head), '', 'counts:', ...fields(counts).map((l) => `  ${l}`), '', ...block('next_step', hints)].join('\n') + '\n';
}

/**
 * With no argument: each .dsl file here as its own model, and . when it would run (C5, C6).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(F log F) where F = folder entries
 * - Cyclomatic Complexity (CC): 5 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 5; threshold <= 15
 * - Caching: none
 */
export function listing(fmt) {
  const names = fs.readdirSync('.', { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
  const arches = names.filter((n) => n.endsWith('.arch'));
  const models = names.filter((n) => n.endsWith('.dsl')).map((file) => ({ file, arch: arches.includes(`${file.slice(0, -4)}.arch`) ? `${file.slice(0, -4)}.arch` : null }));
  const hints = models.length ? [`Run \`archline-axi ${models[0].file}\` to see its architecture`] : ['Run `archline-axi <model.dsl>` with a path to an eventline model'];
  if (models.length > 1 && arches.length <= 1) hints.push('Run `archline-axi .` to read every .dsl file here as one model');
  if (fmt.format === 'json') return fmt.json({ models, next_step: hints });
  return new Formatter('toon').formatOutput('models', models, ['file', 'arch']) + '\n' + block('next_step', hints).join('\n') + '\n';
}

/**
 * check: the findings of the .arch text; the caller exits 1 when one is an error (FR-019).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(f) where f = findings
 * - Cyclomatic Complexity (CC): 3 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 3; threshold <= 15
 * - Caching: none
 */
export function check(o, fmt) {
  const ds = o.checked.diagnostics;
  if (fmt.format === 'json') return fmt.json(ds);
  const rows = ds.map((d) => ({ severity: d.severity, rule: d.rule, message: d.message, line: d.source.line }));
  return `check: ${ds.length} finding(s) in ${archName(o) ?? '(none, using the default)'}\n\n${fmt.formatOutput('findings', rows, ['severity', 'rule', 'message', 'line'])}`;
}

/**
 * graph: the nodes and edges of the projected document (FR-020).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(N + E) after one projection
 * - Cyclomatic Complexity (CC): 2 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 2; threshold <= 15
 * - Caching: none
 */
export function graph(o, fmt) {
  const view = project(documentOf(o));
  if (fmt.format === 'json') return fmt.json({ nodes: view.nodes, edges: view.edges });
  const nodes = view.nodes.map((n) => ({ id: n.id, role: n.role, label: n.label, detail: n.detail }));
  const edges = view.edges.map((e) => ({ from: e.from, to: e.to, label: e.label }));
  return `${fmt.formatOutput('nodes', nodes, ['id', 'role', 'label', 'detail'])}\n${fmt.formatOutput('edges', edges, ['from', 'to', 'label'])}`;
}

// rules: every entry of RULES, keyed by id, in its order (FR-022).
function rules(fmt) {
  const all = Object.entries(RULES).map(([id, r]) => ({ id, severity: r.severity, category: r.category, title: r.title, why: r.why, fix: r.fix }));
  return fmt.format === 'json' ? fmt.json(all) : fmt.formatOutput('rules', all, ['id', 'severity', 'category', 'title']);
}

// draft: archline's starting text in the mode asked for (FR-018); the model only has to translate.
function draft(o, fmt, mode) {
  const archline = createArchline({ clock: systemClock, ids: uuidv7Ids });
  const { arch } = valueOf(archline.changeStyle(archline.initialState(), mode));
  return fmt.format === 'json' ? fmt.json({ arch }) : arch;
}

/**
 * export: the document on stdout, or written to -o, refusing an -o that is one of the model's inputs (FR-010, FR-023).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: O(model): one decode and one encode
 * - Cyclomatic Complexity (CC): 4 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 4; threshold <= 15
 * - Caching: none
 */
export function exportDoc(o, fmt, out) {
  const text = `${encodeDocument(documentOf(o))}\n`;
  if (!out) return text;
  try { fs.writeFileSync(out, text); } catch (e) {
    throw systemError(e) ? new Exit(74, `cannot write ${out}: ${e.code}`) : e;
  }
  return fmt.formatObject('export', { wrote: out, format: DOC_VERSION });
}

// FR-010: an -o that is the model, a file of a folder model, or the sidecar would destroy an input.
function guardOut(target, out) {
  if (!out) return;
  const files = filesOf(target);
  const at = path.resolve(out);
  if (files.models.includes(at)) throw bad(`-o ${out} would overwrite the model`, 'Write the document to a .json file');
  if (files.sidecar && path.resolve(files.sidecar) === at) throw bad(`-o ${out} would overwrite the sidecar`, 'Write the document to a .json file');
}

function helpText(name) {
  if (name && !COMMANDS[name]) throw bad(`unknown command '${name}'`, `Commands: ${NAMES.join(', ')}`);
  const fmt = new Formatter();
  if (name) return [...fields({ usage: usage(name, COMMANDS[name]), does: COMMANDS[name].does }), ...block('flags', flagsOf(COMMANDS[name]).split('; '))].join('\n') + '\n';
  const rows = [{ usage: usage('home', HOME), does: HOME.does }, ...NAMES.map((n) => ({ usage: usage(n, COMMANDS[n]), does: COMMANDS[n].does }))];
  return `description: Agent-ergonomic CLI for archline\n\n${fmt.formatOutput('commands', rows, ['usage', 'does'])}\n${block('flags', [FLAG_HELP.format, FLAG_HELP.help, '-v, --version']).join('\n')}\n`;
}

/**
 * Runs one command and returns { code, stdout } or throws an Exit.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: the command's own
 * - Cyclomatic Complexity (CC): 9 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 9; threshold <= 15
 * - Caching: none
 */
export function runCommand(argv) {
  const inv = invocation(commandOf(argv));
  const { name, values, target } = inv;
  const fmt = new Formatter(values.format);
  if (values.help) return { code: 0, stdout: helpText(name === 'home' ? null : name) };
  if (name === 'help') return { code: 0, stdout: helpText(target) };
  if (name === 'rules') return { code: 0, stdout: rules(fmt) };
  if (name === 'home' && !target) return { code: 0, stdout: listing(fmt) };
  guardOut(target, values.out);
  const o = open(target);
  if (name === 'check') return { code: o.checked.ok ? 0 : 1, stdout: check(o, fmt) };
  const print = { home: () => home(o, fmt), draft: () => draft(o, fmt, values.mode), graph: () => graph(o, fmt), metrics: () => fmt.formatObject('metrics', metrics(documentOf(o))), export: () => exportDoc(o, fmt, values.out) };
  return { code: 0, stdout: print[name]() };
}

/**
 * The CLI: runs the command and maps every outcome to an exit code and stderr (FR-012); a throw no one expected is exit 70.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (one CLI command end to end < 300 ms)
 * - Complexity: the command's own
 * - Cyclomatic Complexity (CC): 4 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/cli.test.js and test/output.test.js; target >= 80%
 * - CRAP Score: 4; threshold <= 15
 * - Caching: none
 */
export function main(argv) {
  try {
    const { code, stdout } = runCommand(argv);
    process.stdout.write(stdout);
    process.exitCode = code;
  } catch (e) {
    const exit = e instanceof Exit ? e : new Exit(70, unexpectedError(e).error.message);
    process.stderr.write([`error: ${exit.message}`, ...(exit.help.length ? block('help', exit.help) : [])].join('\n') + '\n');
    process.exitCode = exit.exitCode;
  }
}
