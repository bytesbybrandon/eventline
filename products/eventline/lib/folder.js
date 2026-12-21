'use strict';

/*
 * A model can be a file or a folder. A folder model is every *.dsl file directly in it (not dot files, not subfolders),
 * read as one model: references resolve across files, and moving a statement between files changes nothing.
 * Node only: the browser bundle never reads files.
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('./parser');
const { createSourceMap } = require('@productline/kernel');

/**
 * The files of a folder whose names end in ext (.dsl by default), sorted; not dot files, not subfolders.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(F log F) where F = directory entries (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Largest nested function: CC 4 measured (branch cov 100%, CRAP 4.0), `.filter((e) => (e.isFile() || e.isSymbolicLink()) && e.name.`
 * - Caching: none
 */
function files(dir, ext = '.dsl') {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => (e.isFile() || e.isSymbolicLink()) && e.name.endsWith(ext) && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/* A folder part or a sidecar as it is joined or parsed: \r\n becomes \n, trailing line breaks become one. */
const prepare = (text) => text.replace(/\r\n/g, '\n').replace(/\n*$/, '\n');
const lines = (text) => text.split('\n').length - 1;

/**
 * The sidecars of the loaded namespaces (#159): [{ namespace, name, text }], namespaces in the order given, each namespace's files by name.
 * A folder's *.<ns> files; a single file's sibling with its last extension replaced by .<ns>. Never the model itself, never for dsl.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(N·F log F + s) where N = namespaces, F = directory entries, s = sidecar characters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 6.0 measured; threshold <= 25
 * - Caching: none
 */
function sidecarsOf(target, isDir, namespaces) {
  const dir = isDir ? target : path.dirname(target);
  const p = path.parse(target);
  const out = [];
  for (const ns of namespaces) {
    if (ns === 'dsl') continue; // *.dsl files are the model
    const names = isDir ? files(dir, '.' + ns) : [p.name + '.' + ns].filter((n) => n !== p.base && fs.existsSync(path.join(dir, n)) && fs.statSync(path.join(dir, n)).isFile());
    for (const name of names) out.push({ namespace: ns, name, text: prepare(fs.readFileSync(path.join(dir, name), 'utf8')) });
  }
  return out;
}

/**
 * The module an --extension names, resolved from cwd: the export, or its default when that is the definition. Throws an Error with the CLI's message.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(1) plus Node's resolution and the module's own load (derived by reading the code)
 * - Cyclomatic Complexity (CC): 6 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 6.0 measured; threshold <= 25
 * - Caching: Node's module cache
 */
function requireExtension(name, cwd) {
  let file;
  try { file = require.resolve(name, { paths: [cwd] }); } catch { throw new Error(`Cannot load extension ${name}: module not found`); }
  let mod;
  try { mod = require(file); } catch (err) { throw new Error(`Cannot load extension ${name}: ${err.message}`); }
  const isDef = (v) => v !== null && typeof v === 'object' && typeof v.namespace === 'string';
  if (isDef(mod)) return mod;
  if (mod && isDef(mod.default)) return mod.default;
  throw new Error(`${name} does not export an extension definition`);
}

/**
 * Loads a file or folder model, with a line locator, a source map and, for the extensions given, their sidecars and overlays.
 * Returns { model, text, files: [{ name, start, end }], locate(line) -> { file, line }, overlays, sources }.
 * Throws an Error naming the file on a parse error, and the kernel's KernelError when the extensions cannot load.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(n·F) where n = characters, F = files (each file parsed alone, then all together); locate is O(F) per line; with extensions, plus the sidecars and the extensions' parsers (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 7.0 measured; threshold <= 25
 * - Caching: none; each file is parsed twice to name the file a parse error is in
 */
function load(target, { extensions = [] } = {}) {
  const isDir = fs.statSync(target).isDirectory();
  const loaded = isDir ? folder(target) : single(target);
  const sources = createSourceMap();
  for (const f of loaded.files) sources.add('model', { line: f.start, count: f.end - f.start + 1, file: f.name });
  if (!extensions.length) return { ...loaded, overlays: {}, sources };
  const sidecars = sidecarsOf(target, isDir, extensions.map((e) => e && e.namespace));
  for (const s of sidecars) sources.add(s.name, { line: 1, count: lines(s.text), file: s.name });
  const ext = require('./rules/extensions');
  ext.attach(loaded.model, { sidecars, sources });
  return { ...loaded, overlays: ext.run(loaded.model, extensions).overlays, sources };
}

/* A single-file model: its text as read (parse() turns its line endings), one file entry. */
function single(target) {
  const text = fs.readFileSync(target, 'utf8');
  const name = path.basename(target);
  const list = [{ name, start: 1, end: text.split('\n').length }];
  return { model: parse(text), text, files: list, locate: (line) => ({ file: name, line }) };
}

/**
 * A folder model: every .dsl part prepared and parsed alone to name the file of a parse error, then joined and parsed as one.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(n·F) where n = characters, F = files; locate is O(F) per line (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
function folder(target) {
  const names = files(target);
  if (!names.length) throw new Error(`No .dsl files in ${target}`);
  const parts = names.map((name) => ({ name, text: prepare(fs.readFileSync(path.join(target, name), 'utf8')) }));
  for (const p of parts) {
    try { parse(p.text); } catch (err) {
      const e = new Error(`${p.name}: ${err.message}`);
      e.file = p.name; e.line = err.line;
      throw e;
    }
  }
  const list = [];
  let at = 1;
  for (const p of parts) { const n = lines(p.text); list.push({ name: p.name, start: at, end: at + n - 1 }); at += n; }
  const text = parts.map((p) => p.text).join('');
  const locate = (line) => { const f = list.find((x) => line >= x.start && line <= x.end); return f ? { file: f.name, line: line - f.start + 1 } : { file: null, line }; };
  return { model: joined(text, locate), text, files: list, locate };
}

/* Parses the joined folder; a repeat across two files (#51) names the file and line of both, as a part's error does.
   shortcut: other joined-only errors (a worker, event or flow declared in two files, a policy clashing with a command) keep joined line numbers, until they carry their first line too. */
function joined(text, locate) {
  try { return parse(text); } catch (err) {
    if (!err.first) throw err;
    const [at, first] = [locate(err.line), locate(err.first)];
    const msg = err.message.replace(` (first on line ${err.first})`, ` (first in ${first.file} on line ${first.line})`).replace(/ \(line \d+\)$/, ` (line ${at.line})`);
    const e = new Error(`${at.file}: ${msg}`);
    e.file = at.file; e.line = at.line;
    throw e;
  }
}

module.exports = { load, files, prepare, requireExtension };
