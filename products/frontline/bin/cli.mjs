// frontline-axi (spec 073): the composition root of the CLI. It reads one eventline model, injects eventline's parse and check
// into frontline(), and prints a part of the result as TOON, JSON or text; only draw writes a file. Built as archline-axi's bin/ is.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createRequire } from 'node:module';
import { frontline, FRONT } from '../src/index.js';
import Formatter, { scalar } from './output.mjs';

const { parse } = createRequire(import.meta.url)('eventline-axi/parser');
const { check: checkModel } = createRequire(import.meta.url)('eventline-axi');

const FORMATS = ['toon', 'json', 'text'];
const COMMON = { format: { type: 'string', short: 'f', default: 'toon' }, help: { type: 'boolean', short: 'h' } };
const FLAG_HELP = { format: '-f, --format <toon|json|text>', help: '-h, --help', out: '-o, --out <file.html>' };
// Each command: its options beyond COMMON, its positionals, what follows them in its usage, and what it does.
const COMMANDS = {
  screens: { args: ['model'], does: 'list the screens, the @trigger lines to copy and the elements with no screen' },
  check: { args: ['model'], does: 'print the coverage findings, other gaps and findings; exit 1 on an error' },
  draw: { options: { out: { type: 'string', short: 'o' } }, args: ['model'], tail: ' -o <file.html>', does: 'write the wireframe page' },
  rules: { args: [], does: 'print the five coverage rules' },
  help: { args: [], optional: ['command'], does: 'show the commands, or one command\'s flags' },
};
const HOME = { args: [], optional: ['model'], does: 'list the models here, or show one model\'s screens' };
const NAMES = Object.keys(COMMANDS);

// An exit that carries its code, its message and an optional help block to the one catch in main.
class Exit extends Error {
  constructor(code, message, help = []) { super(message); this.exitCode = code; this.help = help; }
}
const usage = (name, spec) => `frontline-axi ${name === 'home' ? '' : `${name} `}${spec.args.map((a) => `<${a}>`).join(' ')}${(spec.optional || []).map((a) => `[<${a}>]`).join(' ')}`.replace(/ +$/, '') + (spec.tail || '');
const flagsOf = (spec) => Object.keys({ ...COMMON, ...spec.options }).map((k) => FLAG_HELP[k]).join('; ');
const bad = (message, help) => new Exit(2, message, [help]);
// A TOON list of strings, and TOON key: value lines.
const block = (name, lines) => [`${name}[${lines.length}]:`, ...lines.map((l) => `  - ${scalar(l)}`)];
const fields = (data) => Object.entries(data).map(([k, v]) => `${k}: ${scalar(v)}`);

/** Splits argv into the command, its spec and its arguments: the first word that is not a flag or a flag's value decides. */
export function commandOf(argv) {
  const valued = new Set(['-f', '--format', '-o', '--out']);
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
  return { name, spec, values, target: positionals[0] ?? null };
}

// parseArgs' own messages name the option in quotes; frontline-axi says it in one line of its own (FR-014).
// With strict: true and positionals allowed, these two codes are every ERR_PARSE_ARGS_* error parseArgs throws.
function parseArgsMessage(e) {
  const option = /'([^']+)'/.exec(e.message)?.[1];
  if (e.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION') return `unknown option '${option}'`;
  if (e.code !== 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE') throw e;
  return /does not take an argument/.test(e.message) ? `option '${option}' takes no value` : `option '${option}' needs a value`;
}

// FR-010: draw needs -o, and an -o that resolves to the model would destroy it. Paths are compared as spellings
// (path.resolve), so a symlink or a case-only difference is not caught; any other existing file is overwritten.
function guardOut(name, model, out) {
  if (name !== 'draw') return;
  if (!out) throw bad('draw needs -o <file.html>', `Usage: ${usage('draw', COMMANDS.draw)}`);
  if (path.resolve(out) === path.resolve(model)) throw bad(`-o ${out} would overwrite the model`, 'Write the wireframe to a .html file');
}

// FR-013: a Node system error carries errno or syscall; another ERR_* code is a bug (exit 70).
const systemError = (e) => e?.errno !== undefined || Boolean(e?.syscall);

// FR-012 and FR-013: a folder is refused (contract 068 section 4), a path the system cannot stat is a read error.
function modelOf(model) {
  let stat;
  try { stat = fs.statSync(model); } catch (e) { throw systemError(e) ? new Exit(74, `cannot read ${model}: ${e.code}`) : e; }
  if (stat.isDirectory()) throw bad(`${model} is a folder; frontline-axi reads one .dsl file`, 'Run `frontline-axi` in that folder to list its .dsl files');
}

/** Reads the model and runs the engine once; a parse error is exit 1, a read error 74, anything else a bug (FR-013). */
export function open(model) {
  let text;
  try { text = fs.readFileSync(model, 'utf8'); } catch (e) { throw systemError(e) ? new Exit(74, `cannot read ${model}: ${e.code}`) : e; }
  try {
    return frontline(text, { parse, check: checkModel, file: path.basename(model) });
  } catch (e) {
    if (typeof e?.line === 'number') throw new Exit(1, `parse failed: ${model}:${e.line}: ${e.message}`);
    throw e;
  }
}

// C3: an error counts, and fails check, only when check() did not mark it accepted (eventline-axi validate's rule).
const isError = (f) => f.severity === 'error' && !f.accepted;
const lineOf = (line) => (typeof line === 'number' ? line : null);
// An accepted finding reads as eventline-axi validate shows it: severity accepted and the reason after the message.
const shown = (f) => (f.accepted ? { ...f, severity: 'accepted', message: `${f.message} (accepted: ${f.accepted.reason})` } : f);
const stem = (model) => path.basename(model).replace(/\.dsl$/, '');

/** The home view's numbers (FR-017): screens, coverage findings, other gaps and findings by severity. */
export function countsOf(r) {
  const live = r.findings.filter((f) => !f.accepted);
  const stated = r.screens.filter((s) => s.stated).length;
  return {
    stated_screens: stated, suggested_screens: r.screens.length - stated,
    coverage: r.coverage.reduce((n, i) => n + i.findings.length, 0), gaps: r.otherGaps.length,
    errors: live.filter(isError).length, warnings: live.filter((f) => f.severity === 'warn').length, infos: live.filter((f) => f.severity === 'info').length,
  };
}

/** The home view: the model, its counts and what to run next (FR-017). */
export function home(model, r, fmt) {
  const counts = countsOf(r);
  const total = counts.coverage + counts.gaps + r.findings.length;
  const copy = counts.suggested_screens ? ` and the @trigger lines of ${counts.suggested_screens} suggested screen(s)` : '';
  const hints = [`Run \`frontline-axi screens ${model}\` to list the screens${copy}`];
  if (total) hints.push(`Run \`frontline-axi check ${model}\` to see the ${total} finding(s)`);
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
  const rows = r.screens.map((s) => ({ name: s.name, kind: s.stated ? 'stated' : 'suggested', used_by: s.actors.map((a) => a.name).join(', '), parts: s.parts.length }));
  const copy = r.screens.filter((s) => !s.stated).flatMap((s) => (s.copy || []).map((trigger) => ({ screen: s.name, trigger })));
  const none = r.noScreen.map((n) => ({ name: n.name, by: n.by, line: lineOf(n.line) }));
  return [fmt.formatOutput('screens', rows, ['name', 'kind', 'used_by', 'parts']), fmt.formatOutput('copy', copy, ['screen', 'trigger']), fmt.formatOutput('no_screen', none, ['name', 'by', 'line'])].join('\n');
}

/** check's rows, in the report's order: coverage items, other gaps, then check()'s findings (FR-019). */
export function findingRows(r) {
  const coverage = r.coverage.flatMap((i) => i.findings.map((f) => ({ kind: 'coverage', severity: 'info', rule: i.id, message: f.message, line: lineOf(f.line) })));
  const gaps = r.otherGaps.map((g) => ({ kind: 'gap', severity: 'info', rule: g.id, message: g.message, line: lineOf(g.line) }));
  const found = r.findings.map(shown).map((f) => ({ kind: 'finding', severity: f.severity, rule: f.rule, message: f.message, line: lineOf(f.line) }));
  return [...coverage, ...gaps, ...found];
}

/** check: the findings table, the report in text, and exit 1 on an unaccepted error in every format (FR-019, FR-020). */
export function check(model, r, fmt) {
  const code = r.findings.some(isError) ? 1 : 0;
  if (fmt.format === 'text') return { code, stdout: r.report };
  if (fmt.format === 'json') return { code, stdout: fmt.json({ coverage: r.coverage.map((i) => ({ id: i.id, findings: i.findings })), otherGaps: r.otherGaps, findings: plain(r.findings.map(shown)) }) };
  const rows = findingRows(r);
  return { code, stdout: `check: ${rows.length} finding(s) in ${path.basename(model)}\n\n${fmt.formatOutput('findings', rows, ['kind', 'severity', 'rule', 'message', 'line'])}` };
}

/** draw: writes the page to -o and says what it wrote (FR-021). */
export function draw(r, fmt, out) {
  try { fs.writeFileSync(out, r.html); } catch (e) {
    throw systemError(e) ? new Exit(74, `cannot write ${out}: ${e.code}`) : e;
  }
  return fmt.formatObject('draw', { wrote: out, screens: r.screens.length });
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
  const { name, values, target } = invocation(commandOf(argv));
  const fmt = new Formatter(values.format);
  if (values.help) return { code: 0, stdout: helpText(name === 'home' ? null : name) };
  if (name === 'help') return { code: 0, stdout: helpText(target) };
  if (name === 'rules') return { code: 0, stdout: rules(fmt) };
  if (name === 'home' && !target) return { code: 0, stdout: listing(fmt) };
  guardOut(name, target, values.out);
  modelOf(target);
  const r = open(target);
  if (name === 'check') return check(target, r, fmt);
  const print = { home: () => home(target, r, fmt), screens: () => screens(r, fmt), draw: () => draw(r, fmt, values.out) };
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
