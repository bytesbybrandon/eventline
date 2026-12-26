// frontline-axi (spec 073): the composition root of the CLI. It reads one eventline model, injects eventline's parse and check
// into frontline(), and prints a part of the result as TOON, JSON or text; only draw, design and tokens write a file. Built as archline-axi's bin/ is.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import { frontline, FRONT, countsOf, screenRows, findingRows, checkRows, tally, flowsOf, flowRows, isError, shown } from '../src/index.js';
import { drawPage, statesOf, readTokens, writeTokens, TOKENS, PLAIN } from '../src/design.js';
import Formatter, { scalar } from './output.mjs';

const { parse } = createRequire(import.meta.url)('eventline-axi/parser');
const { check: checkModel } = createRequire(import.meta.url)('eventline-axi');

const FORMATS = ['toon', 'json', 'text'];
const COMMON = { format: { type: 'string', short: 'f', default: 'toon' }, help: { type: 'boolean', short: 'h' } };
const FLAG_HELP = { format: '-f, --format <toon|json|text>', help: '-h, --help', out: '-o, --out <file>', tokens: '--tokens <tokens.json>', all: '--all' };
// Each command: its options beyond COMMON, its positionals, what follows them in its usage, and what it does.
const COMMANDS = {
  screens: { args: ['model'], does: 'list the screens, the @trigger lines to copy and the elements with no screen' },
  check: { options: { all: { type: 'boolean' } }, args: ['model'], tail: ' [--all]', does: 'print how many checks pass, the coverage findings, other gaps and findings; --all lists the passing checks; exit 1 on an error' },
  play: { args: ['model'], optional: ['flow'], does: 'walk each flow: the screen of every stop, who sees and presses what, and what is recorded' },
  draw: { options: { out: { type: 'string', short: 'o' } }, args: ['model'], tail: ' -o <file.html>', does: 'write the wireframe page' },
  design: { options: { out: { type: 'string', short: 'o' }, tokens: { type: 'string' } }, args: ['model'], tail: ' -o <file.html> [--tokens <tokens.json>]', does: 'write the full design: one page to click through every screen, state and flow, in the look of a tokens file' },
  tokens: { options: { out: { type: 'string', short: 'o' } }, args: [], optional: ['tokens.json'], tail: ' [-o <tokens.json>]', does: 'list the names a tokens file can set, or check a file; -o writes a file to start from' },
  rules: { args: [], does: 'print the five coverage rules' },
  help: { args: [], optional: ['command'], does: 'show the commands, or one command\'s flags' },
};
const HOME = { args: [], optional: ['model'], does: 'list the models here, or show one model\'s screens' };
const NAMES = Object.keys(COMMANDS);

// An exit that carries its code, its message and an optional help block to the one catch in main.
class Exit extends Error {
  constructor(code, message, help = []) { super(message); this.exitCode = code; this.help = help; }
}
const usage = (name, spec) => `frontline-axi ${name === 'home' ? '' : `${name} `}${[...spec.args.map((a) => `<${a}>`), ...(spec.optional || []).map((a) => `[<${a}>]`)].join(' ')}`.trimEnd() + (spec.tail || '');
const flagsOf = (spec) => Object.keys({ ...COMMON, ...spec.options }).map((k) => FLAG_HELP[k]).join('; ');
const bad = (message, help) => new Exit(2, message, [help]);
// A TOON list of strings, and TOON key: value lines.
const block = (name, lines) => [`${name}[${lines.length}]:`, ...lines.map((l) => `  - ${scalar(l)}`)];
const fields = (data) => Object.entries(data).map(([k, v]) => `${k}: ${scalar(v)}`);

/** Splits argv into the command, its spec and its arguments: the first word that is not a flag or a flag's value decides. */
export function commandOf(argv) {
  const valued = new Set(['-f', '--format', '-o', '--out', '--tokens']);
  const at = argv.findIndex((a, i) => !a.startsWith('-') && !valued.has(argv[i - 1]));
  const word = at < 0 ? null : argv[at];
  if (word && NAMES.includes(word)) return { name: word, spec: COMMANDS[word], args: argv.filter((_, i) => i !== at) };
  if (word && !fs.existsSync(word) && !/[\\/]/.test(word) && !word.endsWith('.dsl')) {
    throw bad(`unknown command '${word}'`, `Commands: ${NAMES.join(', ')}`);
  }
  return { name: 'home', spec: HOME, args: argv };
}

/** Parses one command's arguments strictly and checks every value, before any file is read (FR-009, FR-010). */
export function invocation({ name, spec, args }) {
  const flags = `Valid flags for ${name === 'home' ? 'frontline-axi <model>' : name}: ${flagsOf(spec)}`;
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
  return { name, spec, values, target: positionals[0] ?? null, flow: positionals[1] ?? null };
}

// parseArgs' own messages name the option in quotes; frontline-axi says it in one line of its own (FR-014).
// With strict: true and positionals allowed, these two codes are every ERR_PARSE_ARGS_* error parseArgs throws.
function parseArgsMessage(e) {
  const option = /'([^']+)'/.exec(e.message)?.[1];
  if (e.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION') return `unknown option '${option}'`;
  if (e.code !== 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE') throw e;
  return /does not take an argument/.test(e.message) ? `option '${option}' takes no value` : `option '${option}' needs a value`;
}

const WRITES = { draw: 'wireframe', design: 'design' };
// Two paths to one file, through links or another spelling too.
function sameFile(a, b) {
  if (path.resolve(a) === path.resolve(b)) return true;
  try {
    const [x, y] = [a, b].map((f) => fs.statSync(f, { bigint: true }));
    return x.dev === y.dev && x.ino === y.ino;
  } catch { return false; } // One is missing or cannot be reached: reading or writing it says so.
}
// FR-010: draw and design need -o, and an -o that leads to a file they read would destroy it; any other existing file is overwritten.
function guardOut(name, model, { out, tokens }) {
  if (!WRITES[name]) return;
  if (!out) throw bad(`${name} needs -o <file.html>`, `Usage: ${usage(name, COMMANDS[name])}`);
  const lost = [[model, 'model'], [tokens, 'tokens file']].find(([file]) => file && sameFile(out, file));
  if (lost) throw bad(`-o ${out} would overwrite the ${lost[1]}`, `Write the ${WRITES[name]} to a .html file`);
}

// FR-013: a Node system error carries errno or syscall; another ERR_* code is a bug (exit 70).
const systemError = (e) => e?.errno !== undefined || Boolean(e?.syscall);

// FR-012 and FR-013: a folder is refused (contract 068 section 4), a path the system cannot stat is a read error.
function modelOf(model) {
  let stat;
  try { stat = fs.statSync(model); } catch (e) { throw systemError(e) ? new Exit(74, `cannot read ${model}: ${e.code}`) : e; }
  if (stat.isDirectory()) throw bad(`${model} is a folder; frontline-axi reads one .dsl file`, 'Run `frontline-axi` in that folder to list its .dsl files');
}

function read(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (e) { throw systemError(e) ? new Exit(74, `cannot read ${file}: ${e.code}`) : e; }
}

/** Reads the model and runs the engine once; a parse error is exit 1, a read error 74, anything else a bug (FR-013). */
export function open(model) {
  const text = read(model);
  try {
    return frontline(text, { parse, check: checkModel, file: path.basename(model) });
  } catch (e) {
    if (typeof e?.line === 'number') throw new Exit(1, `parse failed: ${model}:${e.line}: ${e.message}`);
    throw e;
  }
}

const stem = (model) => path.basename(model).replace(/\.dsl$/, '');

/** The home view: the model, its counts and what to run next (FR-017). */
export function home(model, r, fmt) {
  const counts = countsOf(r);
  const total = counts.coverage + counts.gaps + r.findings.length;
  const copy = counts.suggested_screens ? ` and the @trigger lines of ${counts.suggested_screens} suggested screen(s)` : '';
  const hints = [`Run \`frontline-axi screens ${model}\` to list the screens${copy}`];
  if (total) hints.push(`Run \`frontline-axi check ${model}\` to see the ${total} finding(s)`);
  if (r.model.flows.length) hints.push(`Run \`frontline-axi play ${model}\` to walk its ${r.model.flows.length} flow(s)`);
  hints.push(`Run \`frontline-axi draw ${model} -o ${stem(model)}.frontline.html\` to write the wireframe`);
  if (fmt.format === 'json') return fmt.json({ model, counts, next_step: hints });
  const head = fields({ description: 'Screens an eventline model states, and what it leaves unsaid about them', model });
  return [...head, '', 'counts:', ...fields(counts).map((l) => `  ${l}`), '', ...block('next_step', hints)].join('\n') + '\n';
}

/** With no argument: each .dsl file here (FR-017a); folder models are out of scope, so . is never suggested. */
export function listing(fmt) {
  const models = fs.readdirSync('.', { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.') && e.name.endsWith('.dsl')).map((e) => ({ file: e.name })).sort((a, b) => (a.file < b.file ? -1 : 1));
  const hints = models.length ? [`Run \`frontline-axi ${models[0].file}\` to see its screens`] : ['Run `frontline-axi <model.dsl>` with a path to an eventline model'];
  if (fmt.format === 'json') return fmt.json({ models, next_step: hints });
  return new Formatter('toon').formatOutput('models', models, ['file']) + '\n' + block('next_step', hints).join('\n') + '\n';
}

// Engine objects carry the parsed model's elements; JSON prints only the screen and part fields (FR-018).
const MODEL_KEYS = new Set(['command', 'view', 'element', 'policy']);
const plain = (data) => JSON.parse(JSON.stringify(data, (k, v) => (MODEL_KEYS.has(k) ? undefined : v)));

/** screens: the screens, the @trigger lines of the suggested ones, and the elements with no screen (FR-018). */
export function screens(r, fmt) {
  if (fmt.format === 'json') return fmt.json(plain({ screens: r.screens, no_screen: r.noScreen }));
  const { screens: rows, copy, noScreen: none } = screenRows(r);
  return [fmt.formatOutput('screens', rows, ['name', 'kind', 'used_by', 'parts']), fmt.formatOutput('copy', copy, ['screen', 'trigger']), fmt.formatOutput('no_screen', none, ['name', 'by', 'line'])].join('\n');
}

/** play: the flows and their stops, or one flow's; a model with no flow is told the form of one (spec 080 FR-007). */
export function play(model, r, fmt, name) {
  const all = flowsOf(r);
  const flows = name ? all.filter((f) => f.name === name) : all;
  if (name && !flows.length) throw bad(`unknown flow '${name}'`, `Flows in ${model}: ${all.map((f) => f.name).join(', ') || 'none'}`);
  const hints = all.length ? [] : [`${model} has no flow: add a line such as flow Name "What the person does" { ReadModel, command }`];
  if (fmt.format === 'json') return fmt.json({ flows, ...(hints.length && { next_step: hints }) });
  const rows = flowRows(flows);
  const head = fmt.formatOutput('flows', rows.flows, ['name', 'stops', 'screens', 'people', 'line']);
  if (hints.length) return `${head}\n${block('next_step', hints).join('\n')}\n`;
  return `${head}\n${fmt.formatOutput('stops', rows.stops, ['flow', 'stop', 'screen', 'who', 'sees', 'press', 'records', 'gap'])}`;
}

/** check: the findings table, the report in text, and exit 1 on an unaccepted error in every format (FR-019, FR-020). */
export function check(model, r, fmt, all) {
  const code = r.findings.some(isError) ? 1 : 0;
  const passing = all ? checkRows(r) : [];
  const table = all ? `\n${fmt.formatOutput('passing', passing, ['rule', 'message', 'counted', 'line'])}` : '';
  if (fmt.format === 'text') return { code, stdout: r.report + table };
  const passes = (id) => all && { passing: passing.filter((p) => p.rule === id) };
  if (fmt.format === 'json') return { code, stdout: fmt.json({ coverage: r.coverage.map((i) => ({ id: i.id, ...tally([i]), findings: i.findings, ...passes(i.id) })), otherGaps: r.otherGaps, findings: plain(r.findings.map(shown)) }) };
  const rows = findingRows(r);
  const { checks, checks_passed: passed } = tally(r.coverage);
  return { code, stdout: `check: ${rows.length} finding(s) in ${path.basename(model)}\ncoverage: ${passed} of ${checks} checks pass\n\n${fmt.formatOutput('findings', rows, ['kind', 'severity', 'rule', 'message', 'line'])}${table}` };
}

function write(out, text, flag = 'w') {
  try { fs.writeFileSync(out, text, { flag }); } catch (e) {
    if (e?.code === 'EEXIST') throw bad(`${out} exists`, 'Name a new file');
    throw systemError(e) ? new Exit(74, `cannot write ${out}: ${e.code}`) : e;
  }
}

/** draw: writes the page to -o and says what it wrote (FR-021). */
export function draw(r, fmt, out) {
  write(out, r.html);
  return fmt.formatObject('draw', { wrote: out, screens: r.screens.length });
}

// Reads a tokens file; every problem in it is reported at once and ends the run (spec 080 FR-042).
function openTokens(file) {
  const t = readTokens(read(file));
  if (!t.ok) throw new Exit(1, `${file} cannot be used, problems: ${t.problems.length}`, t.problems.map((p) => p.message));
  return t;
}

// What a reader of a tokens file should know about how it was used (FR-023 to FR-025, FR-041).
function notesOf(t) {
  const plainNames = t.rows.filter((x) => x.from === 'plain').map((x) => x.name);
  return [
    ...(t.set === null ? [] : [`The group ${t.set} was read as the whole file`]),
    ...(plainNames.length ? [`Not in the file, so plain: ${plainNames.join(', ')}`] : []),
    ...(t.unused.count ? [`Tokens frontline does not use: ${t.unused.count}${t.unused.names.length ? `, among them ${t.unused.names.join(', ')}` : ''}`] : []),
    ...t.contrast.filter((c) => c.changed).map((c) => `${c.text} on ${c.on} has a contrast of ${c.contrast} to 1, under 4.5, so it is drawn in ${c.drawn}`),
    ...(t.rows.some((x) => x.kind === 'fontFamily' && x.from === 'file') ? ['Fonts are named, not loaded: they show only where they are installed'] : []),
  ];
}
const noted = (text, notes) => (notes.length ? `${text}\n${block('notes', notes).join('\n')}\n` : text);

/** tokens: the names with their plain values, one file checked, or with -o the starter, which never replaces a file (FR-043, FR-044). */
export function tokens(file, fmt, out) {
  if (out !== undefined) {
    if (file !== null) throw bad('tokens -o writes a file to start from, so it reads none', 'Give either a file to check or -o');
    write(out, writeTokens(PLAIN), 'wx');
    return fmt.formatObject('tokens', { wrote: out, names: TOKENS.length });
  }
  if (file === null) {
    const rows = TOKENS.map(([name, kind, value]) => ({ name, kind, value }));
    return fmt.format === 'json' ? fmt.json(rows) : fmt.formatOutput('tokens', rows, ['name', 'kind', 'value']);
  }
  const t = openTokens(file);
  const notes = notesOf(t);
  if (fmt.format === 'json') return fmt.json({ tokens: t.rows, contrast: t.contrast, notes });
  return noted(`${fmt.formatOutput('tokens', t.rows, ['name', 'kind', 'value', 'from'])}\n${fmt.formatOutput('contrast', t.contrast, ['text', 'on', 'contrast', 'drawn'])}`, notes);
}

/** design: writes the full design to -o and says what it wrote and in which theme (spec 080 FR-016). */
export function design(model, r, fmt, { out, tokens: file }) {
  const t = file === undefined ? null : openTokens(file);
  write(out, drawPage(r, { file: path.basename(model), ...(t && { theme: t.theme, tokens: path.basename(file) }) }));
  const states = r.screens.reduce((n, s) => n + statesOf(s).length, 0);
  const set = t && t.rows.filter((x) => x.from === 'file').length;
  const data = { wrote: out, screens: r.screens.length, states, flows: r.model.flows.length, theme: t ? `${file}: ${set} of ${TOKENS.length} names` : 'plain: no tokens file was given' };
  const notes = t ? notesOf(t) : [];
  return fmt.format === 'json' ? fmt.json({ ...data, ...(t && { notes }) }) : noted(fmt.formatObject('design', data), notes);
}

// rules: every front rule, in its order (FR-022).
function rules(fmt) {
  const all = FRONT.rules.map(({ id, severity, category, title, why, fix }) => ({ id, severity, category, title, why, fix }));
  return fmt.format === 'json' ? fmt.json(all) : fmt.formatOutput('rules', all, ['id', 'severity', 'category', 'title']);
}

function helpText(name) {
  if (name && !COMMANDS[name]) throw bad(`unknown command '${name}'`, `Commands: ${NAMES.join(', ')}`);
  const fmt = new Formatter();
  if (name) return [...fields({ usage: usage(name, COMMANDS[name]), does: COMMANDS[name].does }), ...block('flags', flagsOf(COMMANDS[name]).split('; '))].join('\n') + '\n';
  const rows = [{ usage: usage('home', HOME), does: HOME.does }, ...NAMES.map((n) => ({ usage: usage(n, COMMANDS[n]), does: COMMANDS[n].does }))];
  return `description: Agent-ergonomic CLI for frontline\n\n${fmt.formatOutput('commands', rows, ['usage', 'does'])}\n${block('flags', [FLAG_HELP.format, FLAG_HELP.help, '-v, --version']).join('\n')}\n`;
}

/** Runs one command and returns { code, stdout } or throws an Exit. */
export function runCommand(argv) {
  const { name, values, target, flow } = invocation(commandOf(argv));
  const fmt = new Formatter(values.format);
  if (values.help) return { code: 0, stdout: helpText(name === 'home' ? null : name) };
  if (name === 'help') return { code: 0, stdout: helpText(target) };
  if (name === 'rules') return { code: 0, stdout: rules(fmt) };
  if (name === 'home' && !target) return { code: 0, stdout: listing(fmt) };
  if (name === 'tokens') return { code: 0, stdout: tokens(target, fmt, values.out) };
  guardOut(name, target, values);
  modelOf(target);
  const r = open(target);
  if (name === 'check') return check(target, r, fmt, values.all);
  const print = { home: () => home(target, r, fmt), screens: () => screens(r, fmt), play: () => play(target, r, fmt, flow), draw: () => draw(r, fmt, values.out), design: () => design(target, r, fmt, values) };
  return { code: 0, stdout: print[name]() };
}

/** The CLI: runs the command and maps every outcome to an exit code and stderr (FR-013); a throw no one expected is exit 70. */
export function main(argv) {
  try {
    const { code, stdout } = runCommand(argv);
    process.stdout.write(stdout);
    process.exitCode = code;
  } catch (e) {
    const exit = e instanceof Exit ? e : new Exit(70, `frontline-axi hit an unexpected error: ${e?.message ?? e}`);
    process.stderr.write([`error: ${exit.message}`, ...(exit.help.length ? block('help', exit.help) : [])].join('\n') + '\n');
    process.exitCode = exit.exitCode;
  }
}
