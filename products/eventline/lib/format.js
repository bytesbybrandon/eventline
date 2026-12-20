'use strict';

/*
 * The formatter (#30): lays a model out again without changing what it means.
 *
 * Layout only: the indentation at the start of each line, trailing whitespace, blank lines and the final line break.
 * Line breaks and the spacing inside a line stay as written, and so does every byte of raw text, the text the parser
 * keeps as written: extension blocks, scenario bodies, annotation arguments that span lines, block comments and strings
 * that span lines. Indentation is two spaces per level (docs/LANGUAGE.md, "Layout").
 *
 * format() parses its own result and compares the two models without line numbers, so a formatter bug returns the text
 * unchanged with a FormatError instead of changing a model. Pure: no file or network access. It is its own package entry,
 * eventline-axi/format, and is not exported from lib/index.js, so the browser bundle site/eventline.js does not grow;
 * scripts/build-site.js bundles it alone as site/format.js against the parser already in site/eventline.js.
 */

const { parse } = require('./parser');
const { blockComments } = require('./comments');

class FormatError extends Error {
  constructor() {
    super('format would change the model; the text is unchanged. Please report this with the model.');
    this.name = 'FormatError';
  }
}

const INDENT = '  ';
const OPENERS = '({[';
const CLOSERS = ')}]';
const ANNOTATION = /@[A-Za-z_][\w-]*(?:\.[A-Za-z_][\w-]*)?\(/y;
const ATTRIBUTE = /^[ \t]*[a-z][a-z-]*[ \t]*:/;

/* The model as the guarantee test pins it, without line numbers, which blank-line runs move. */
const shape = (m) => JSON.stringify({ ...m.toJSON(), declarations: m.declarations }, (k, v) => (k === 'line' || k === 'endLine' ? undefined : v));

/* The index just past the string that opens at i; one that never closes runs to the end, as the parser reads it. */
function stringEnd(s, i) {
  let j = i + 1;
  while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
  return Math.min(j + 1, s.length);
}

/* `//` opens a comment anywhere between tokens, and inside brackets after whitespace, an opener or a comma (lib/comments.js). */
const lineComment = (s, i, between) => s[i] === '/' && s[i + 1] === '/' && (between || i === 0 || /[\s({[,]/.test(s[i - 1]));

class Text {
  constructor(text) {
    this.s = text;
    this.lines = text.split('\n');
    this.starts = [0];
    for (let k = 0; k < text.length; k++) if (text.charCodeAt(k) === 10) this.starts.push(k + 1);
    this.raw = new Uint8Array(this.lines.length); // 1: kept byte for byte
    this.trail = new Uint8Array(this.lines.length); // 1: trailing whitespace is raw text
    this.blocks = blockComments(text).spans;
  }

  lineOf(at) {
    let lo = 0;
    let hi = this.starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.starts[mid] <= at) lo = mid; else hi = mid - 1;
    }
    return lo;
  }

  /* Raw text that opens at offset a and ends just before b: the opener's line keeps its trailing whitespace, the lines after it stay as written. */
  rawSpan(a, b) {
    const first = this.lineOf(a);
    const last = this.lineOf(Math.max(a, b - 1));
    if (last === first) return;
    this.trail[first] = 1;
    for (let l = first + 1; l <= last; l++) this.raw[l] = 1;
  }

  /* The block comment holding offset `at`, by binary search, or null. */
  blockAt(at) {
    const b = this.blocks;
    let lo = 0;
    let hi = b.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (b[mid][1] <= at) lo = mid + 1; else hi = mid; }
    return lo < b.length && b[lo][0] <= at ? b[lo] : null;
  }
}

/* The ")" that closes the "(" at i, skipping strings and block comments; -1 when none. */
function closeParen(t, i) {
  const s = t.s;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '"') { j = stringEnd(s, j) - 1; continue; }
    const b = c === '/' && s[j + 1] === '*' ? t.blockAt(j) : null;
    if (b) j = b[1] - 1;
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return j;
  }
  return -1;
}

/**
 * The spans whose text the parser keeps as written and that bracket counting skips, known before the pass:
 * block comments, extension block bodies and scenario bodies, sorted by start. Marks their raw lines.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms for one CLI command; format at 50x)
 * - Complexity: O(k log k + s) where k = spans, s = characters of scenario bodies (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 8.0 measured; threshold <= 15
 * - Caching: none
 */
function knownSpans(t, model) {
  const spans = t.blocks.slice();
  for (const [a, b] of t.blocks) t.rawSpan(a, b);
  for (const x of model.extensionBlocks) {
    const open = t.s.indexOf('{', t.starts[x.line - 1]);
    const close = t.starts[x.endLine - 1] + t.lines[x.endLine - 1].lastIndexOf('}');
    t.rawSpan(open, close + 1);
    spans.push([open + 1, close]);
  }
  for (const el of [...model.commands, ...model.views]) {
    for (const sc of el.scenarios) {
      // the body runs from the line after the head to the line that is only "}", as parseScenario reads it
      let close = sc.line;
      while (close < t.lines.length - 1 && t.lines[close].trim() !== '}') close++;
      for (let l = sc.line; l <= close; l++) t.raw[l] = 1;
      spans.push([t.starts[sc.line], t.starts[close] + t.lines[close].indexOf('}')]);
    }
  }
  return spans.sort((p, q) => p[0] - q[0]);
}

/* The 0-based lines where a statement starts: the line of every top-level element the parser returns. */
function statementStarts(model) {
  const els = [model.system, ...model.contexts, ...model.actors, ...model.services, ...model.workers, ...model.extensionBlocks,
    ...model.boundaries, ...model.views, ...model.commands, ...model.policies, ...model.declarations, ...model.flows];
  return new Set(els.filter(Boolean).map((el) => el.line - 1));
}

/* True when every non-space character from offset i to the line end is inside a comment. */
function commentOnly(t, i, end) {
  const s = t.s;
  let seen = false;
  while (i < end) {
    if (s[i] === ' ' || s[i] === '\t') { i++; continue; }
    const b = t.blockAt(i);
    if (b && b[0] === i) { i = b[1]; seen = true; continue; }
    return s[i] === '/' && s[i + 1] === '/';
  }
  return seen;
}

/* Past the raw text that starts at offset i: a string, or an annotation's arguments, marking their lines raw when they span lines; -1 when none starts here. */
function skipRaw(t, i) {
  const s = t.s;
  if (s[i] === '"') { const e = stringEnd(s, i); t.rawSpan(i, e); return e; }
  if (s[i] !== '@') return -1;
  ANNOTATION.lastIndex = i;
  if (!ANNOTATION.test(s)) return -1;
  const close = closeParen(t, ANNOTATION.lastIndex - 1);
  if (close < 0) return -1;
  t.rawSpan(ANNOTATION.lastIndex, close + 1);
  return close + 1;
}

/* Past the known raw span holding offset i, or -1; the cursor st.k only moves forward. */
function skipKnown(st, i) {
  const known = st.known;
  while (st.k < known.length && known[st.k][1] <= i) st.k++;
  return st.k < known.length && known[st.k][0] <= i ? known[st.k][1] : -1;
}

/**
 * Reads the brackets of one line from offset i to end, outside raw text, strings and comments, and marks the raw text it meets.
 * Returns the offset to resume from, past `end` when raw text runs on to later lines.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms for one CLI command; format at 50x)
 * - Complexity: O(c) where c = characters read, each read once over the whole pass (derived by reading the code)
 * - Cyclomatic Complexity (CC): 10 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 10.0 measured; threshold <= 15
 * - Caching: none
 */
function brackets(t, st, i, end, level, ctxLine) {
  const s = t.s;
  while (i < end) {
    const top = st.stack[st.stack.length - 1];
    if (lineComment(s, i, !top || top.ctx)) return end;
    let skip = skipKnown(st, i);
    if (skip < 0) skip = skipRaw(t, i);
    if (skip >= 0) { i = skip; continue; }
    if (OPENERS.includes(s[i])) st.stack.push({ level, ctx: s[i] === '{' && !top && ctxLine });
    else if (CLOSERS.includes(s[i])) st.stack.pop();
    i++;
  }
  return i;
}

const space = (s, i, end) => { while (i < end && (s[i] === ' ' || s[i] === '\t')) i++; return i; };

/**
 * Places one line outside raw text: pops its leading closers, sets its kind, level and body level, and returns where its brackets start.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms for one CLI command; format at 50x)
 * - Complexity: O(w) where w = leading whitespace and closers, plus commentOnly on the line (derived by reading the code)
 * - Cyclomatic Complexity (CC): 11 measured; target <= 12
 * - Branch Coverage: 93.3% measured; target >= 80%
 * - CRAP Score: 11.0 measured; threshold <= 15
 * - Caching: none
 */
function place(t, st, out, L, i, end) {
  const s = t.s;
  let closed = null;
  for (i = space(s, i, end); i < end && CLOSERS.includes(s[i]); i = space(s, i + 1, end)) closed = st.stack.pop() || closed;
  const owner = st.stack[st.stack.length - 1];
  out.base[L] = owner ? owner.level + 1 : 0;
  if (closed) { out.kind[L] = 'code'; out.level[L] = closed.level; out.closes[L] = 1; return i; }
  out.kind[L] = kindOf(t, i, end);
  const attribute = !!owner && owner.ctx && ATTRIBUTE.test(t.lines[L]);
  out.level[L] = out.base[L] + (furtherLine(out.kind[L], owner, st.starts.has(L) || attribute) ? 1 : 0);
  return attribute ? end : i; // a context attribute's value runs to the line end and opens nothing
}

const kindOf = (t, i, end) => (i === end ? 'blank' : commentOnly(t, i, end) ? 'comment' : 'code');
/* A further line of a statement: code at the top level or in a context body that neither starts a statement nor is an attribute. */
const furtherLine = (kind, owner, starts) => kind === 'code' && (!owner || owner.ctx) && !starts;

/**
 * The level of every line outside raw text, in one pass with a bracket stack (docs/LANGUAGE.md, "Layout").
 * Returns { level, kind } per line; kind is 'blank', 'raw', 'comment' or 'code'.
 * A comment-only line takes the level of the next code line; before a closer, or with no code line after it, its own body's level.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms for one CLI command; format at 50x)
 * - Complexity: O(n) where n = characters, after knownSpans sorts the raw spans (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 12
 * - Branch Coverage: 100% measured; target >= 80%
 * - CRAP Score: 8.0 measured; threshold <= 15
 * - Caching: none
 */
function levels(t, model) {
  const contexts = new Set(model.contexts.map((c) => c.line - 1));
  const n = t.lines.length;
  const out = { level: new Int32Array(n), base: new Int32Array(n), closes: new Uint8Array(n), kind: new Array(n) };
  const st = { stack: [], known: knownSpans(t, model), k: 0, starts: statementStarts(model) };
  let resume = 0;
  for (let L = 0; L < n; L++) {
    const end = t.starts[L] + t.lines[L].length;
    let i = Math.max(t.starts[L], resume);
    if (t.raw[L]) out.kind[L] = 'raw';
    else i = place(t, st, out, L, i, end);
    resume = brackets(t, st, i, end, out.level[L], contexts.has(L));
  }
  let next = -1;
  for (let L = n - 1; L >= 0; L--) {
    if (out.kind[L] === 'code') next = L;
    else if (out.kind[L] === 'comment') out.level[L] = next < 0 || out.closes[next] ? out.base[L] : out.level[next];
  }
  return out;
}

/**
 * Formats a model: { text, error }, error null, the ParseError, or a FormatError when the result would change the model.
 * On an error the text is the input as given. Never throws.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms for one CLI command; format at 50x in scripts/bench.js)
 * - Complexity: O(n + k log k) where n = characters, k = raw spans; two parses (derived by reading the code)
 * - Cyclomatic Complexity (CC): 11 measured; target <= 12
 * - Branch Coverage: 95.7% measured; target >= 80%
 * - CRAP Score: 11.0 measured; threshold <= 15
 * - Caching: none
 */
function format(input) {
  const text = input.replace(/\r\n?/g, '\n');
  let model;
  try { model = parse(text); } catch (error) { return { text: input, error }; }
  const t = new Text(text);
  const { level, kind } = levels(t, model);
  const out = [];
  let blank = false;
  for (let L = 0; L < t.lines.length; L++) {
    if (kind[L] === 'blank') { blank = true; continue; }
    if (blank && out.length) out.push('');
    blank = false;
    if (kind[L] === 'raw') { out.push(t.lines[L]); continue; }
    const body = t.lines[L].replace(/^[ \t]+/, '');
    out.push(INDENT.repeat(level[L]) + (t.trail[L] ? body : body.replace(/[ \t]+$/, '')));
  }
  const result = out.length ? `${out.join('\n')}\n` : '';
  try {
    if (shape(parse(result)) === shape(model)) return { text: result, error: null };
  } catch { /* a result that does not parse is a formatter bug, reported below */ }
  return { text: input, error: new FormatError() };
}

module.exports = { format, FormatError };
