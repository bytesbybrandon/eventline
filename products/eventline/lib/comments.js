'use strict';

/*
 * Block comments, written from slash-star to star-slash: the one scanner the parser and every editor use.
 *
 * It reads the text in the regimes the parser reads it in (docs/LANGUAGE.md, "Strings, comments and repeated blocks"):
 *   between tokens        a block opens anywhere outside a string, as // does;
 *   inside ( ), { }, [ ]  it opens only at a line start or after whitespace, "(", "{", "[" or ",";
 *   a context attribute   it opens at the value start or after whitespace, outside quotes, and the value runs on
 *                         to the end of the line where the block closes;
 *   a scenario body       prose has no comments; a typed step reads its brackets, and a block there closes on its line;
 *   an extension block    as inside brackets, but only "{" and "}" count, so a stray ")" in a tool's text changes nothing (#158).
 * Blocks do not nest: the first close ends a block.
 */

const STEP_START = /^\s*(given\s*\[|when\s+[A-Za-z_][\w-]*\s*\(|then\s*\[|then\s+reject\s)/;
const SCENARIO_NAME = /"(?:[^"\\]|\\.)*"/y;
const CONTEXT_HEAD = /[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)*/y;
// between tokens: a string, a comment, an opener, a closer, or a word that changes the regime
// (a word's first group is the character before it: no lookbehind, for older browsers)
// `extension` counts only with its head, `extension ns {` on one line, so `extension:` stays a context attribute
const TOKEN = /"|\/\/|\/\*|[({[]|\}|(?:^|[^\w-])(context|scenario|extension(?=[ \t]+[\w-]+[ \t]*\{))(?![\w-])/g;
// the same in a context body, where `name:` also starts an attribute value
const CONTEXT_TOKEN = /"|\/\/|\/\*|[({[]|\}|(?:^|[^\w-])(context|scenario|extension(?=[ \t]+[\w-]+[ \t]*\{))(?![\w-])|(?:^|[^\w-])([a-z][a-z-]*)[ \t]*:[ \t]*/g;
const BRACKET = /("|\/\/|\/\*)|([({[])|[\])}]/g;
// in an extension block only braces count (#158)
const BRACE = /("|\/\/|\/\*)|(\{)|\}/g;

const lineEnd = (s, i) => { const n = s.indexOf('\n', i); return n < 0 ? s.length : n; };

/* Skips a string from its opening quote; one that never closes runs to `limit`. */
function skipString(st, limit) {
  const s = st.s;
  for (let j = s.indexOf('"', st.i + 1); j >= 0 && j < limit; j = s.indexOf('"', j + 1)) {
    let k = j;
    while (s[k - 1] === '\\' && k - 1 > st.i) k--;
    if ((j - k) % 2 === 0) { st.i = j + 1; return; }
  }
  st.i = limit;
}

/* Records the block that opens at st.i. With a `limit`, a block that does not close before it is no block. Returns false at an unclosed block. */
function block(st, limit) {
  const at = st.i;
  const close = st.s.indexOf('*/', at + 2);
  if (close >= 0 && close + 2 <= limit) {
    st.spans.push([at, close + 2]);
    st.i = st.lastEnd = close + 2;
    return true;
  }
  if (limit < st.s.length) { st.i = at + 2; return true; }
  st.spans.push([at, st.s.length]);
  st.unclosed = at;
  st.i = st.s.length;
  return false;
}

/* After whitespace, an opener or a comma, at a line start, or right after another block: where // and a block may open inside brackets. */
const guarded = (st, extra) => st.i === 0 || st.i === st.lastEnd || extra.includes(st.s[st.i - 1]);
/* At the value start, after whitespace, or right after another block: where // and a block may open in a context attribute value. */
const valueGuard = (st, start) => st.i === start || st.i === st.lastEnd || /\s/.test(st.s[st.i - 1]);

/* Inside brackets, a string or a comment where one may open; anything else that starts with "/" is one plain character. False at an unclosed block. */
function skipText(st, t, limit) {
  if (t === '"') { skipString(st, limit); return true; }
  if (!guarded(st, ' \t\n({[,')) { st.i += 1; return true; }
  if (t === '//') { st.i = lineEnd(st.s, st.i); return true; }
  return block(st, limit);
}

/**
 * Inside ( ), { } or [ ]: from the opener at st.i to its partner, as Scanner.balanced() in lib/parser.js reads it; with BRACE, only braces count, as in an extension block.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(r) where r = characters of the region (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
function brackets(st, limit, re = BRACKET) {
  let depth = 0;
  re.lastIndex = st.i;
  for (let m; (m = re.exec(st.s)) && m.index < limit;) {
    st.i = m.index;
    st.i++;
    if (m[1]) { st.i--; if (!skipText(st, m[1], limit)) return; }
    else if (m[2]) depth++;
    else if (--depth === 0) return;
    re.lastIndex = st.i;
  }
  st.i = Math.max(st.i, limit);
}

/**
 * A context attribute value, from its first character: to the line end, or on to the end of the line where a block in it closes.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(v) where v = characters of the value (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 8.0 measured; threshold <= 10
 * - Caching: none
 */
function attribute(st) {
  const s = st.s;
  const start = st.i;
  let end = lineEnd(s, start);
  while (st.i < end) {
    const two = s.slice(st.i, st.i + 2);
    if (two[0] === '"') skipString(st, end);
    else if ((two !== '//' && two !== '/*') || !valueGuard(st, start)) st.i++;
    else if (two === '//') st.i = end;
    else if (!block(st, s.length)) return;
    else end = Math.max(end, lineEnd(s, st.i));
  }
}

/* The step lines of a typed scenario: each reads its brackets on its own line. */
function steps(st, lines) {
  for (const [a, b] of lines) {
    for (st.i = a; st.i < b;) {
      const c = st.s[st.i];
      if (c === '[' || c === '(') brackets(st, b);
      else if (c === '"') skipString(st, b);
      else st.i++;
    }
  }
}

/**
 * A scenario body, from its first line to the line that is only "}", as parseScenario in lib/parser.js reads it.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(b) where b = characters of the body (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 4.0 measured; threshold <= 10
 * - Caching: none
 */
function scenario(st) {
  const s = st.s;
  const lines = [];
  for (let at = st.i; at < s.length; at = st.i = lines[lines.length - 1][1] + 1) {
    const end = lineEnd(s, at);
    if (s.slice(at, end).trim() === '}') { st.i = end; break; }
    lines.push([at, end]);
  }
  const after = st.i;
  if (lines.some(([a, b]) => STEP_START.test(s.slice(a, b)))) steps(st, lines);
  st.i = after;
}

/* Between tokens: whitespace and comments. False at an unclosed block. */
function skipGap(st) {
  for (;;) {
    while (/\s/.test(st.s[st.i] || '')) st.i++;
    if (st.s.startsWith('//', st.i)) st.i = lineEnd(st.s, st.i);
    else return !st.s.startsWith('/*', st.i) || (block(st, st.s.length) && skipGap(st));
  }
}

/* After the word `context`: its name and "{", with whitespace and comments between. True when a context body opens. */
function contextOpens(st) {
  if (!skipGap(st)) return false;
  CONTEXT_HEAD.lastIndex = st.i;
  if (!CONTEXT_HEAD.exec(st.s)) return false;
  st.i = CONTEXT_HEAD.lastIndex;
  if (!skipGap(st) || st.s[st.i] !== '{') return false;
  st.i++;
  return true;
}

/* Spaces, tabs and block comments that stay on one line. */
function skipInline(st) {
  for (;;) {
    while (st.s[st.i] === ' ' || st.s[st.i] === '\t') st.i++;
    const close = st.s.startsWith('/*', st.i) ? st.s.indexOf('*/', st.i + 2) : -1;
    if (close < 0 || st.s.slice(st.i, close).includes('\n')) return;
    st.spans.push([st.i, close + 2]);
    st.i = st.lastEnd = close + 2;
  }
}

/* After the word `scenario`: its quoted name, "{" and the line end, with comments between, as parseScenario reads the head.
   True when a scenario body starts at st.i. */
function scenarioOpens(st) {
  if (!skipGap(st)) return false;
  SCENARIO_NAME.lastIndex = st.i;
  if (!SCENARIO_NAME.test(st.s)) return false;
  st.i = SCENARIO_NAME.lastIndex;
  skipInline(st);
  if (st.s[st.i] !== '{') return false;
  st.i++;
  skipInline(st);
  if (st.s[st.i] !== '\n') return false;
  st.i++;
  return true;
}

/* What each token between tokens does; false stops the current level (its context closed, or a block never closed). */
const opener = (st, m) => { st.i = m.index; brackets(st, st.s.length); return true; };
const ON = {
  '"': (st, m) => { st.i = m.index; skipString(st, st.s.length); return true; },
  '//': (st) => { st.i = lineEnd(st.s, st.i); return true; },
  '/*': (st, m) => { st.i = m.index; return block(st, st.s.length); },
  '}': (st, m, inContext) => !inContext,
  '(': opener,
  '{': opener,
  '[': opener,
  context: (st) => { if (contextOpens(st)) tokens(st, true); return true; },
  scenario: (st) => { if (scenarioOpens(st)) scenario(st); return true; },
  extension: (st) => { st.i = st.s.indexOf('{', st.i); brackets(st, st.s.length, BRACE); return true; },
  attribute: (st, m, inContext) => { if (inContext) attribute(st); return true; },
};

/**
 * Between tokens: the top level, or a context body when `inContext` (it ends at the context's "}").
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(n) where n = characters (derived by reading the code)
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
function tokens(st, inContext) {
  const re = inContext ? CONTEXT_TOKEN : TOKEN;
  re.lastIndex = st.i;
  for (let m; (m = re.exec(st.s)) && m.index <= st.lastOpen;) {
    st.i = m.index + m[0].length;
    if (!ON[m[1] || (m[2] ? 'attribute' : m[0])](st, m, inContext)) return;
    re.lastIndex = st.i;
  }
  st.i = st.s.length;
}

/**
 * Finds every block comment in a model text.
 * Returns { spans: [[start, end], ...] in text order, end just past the close, unclosed: start of a block that never closes, else -1 }.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
 * - Complexity: O(n) where n = characters; O(n) native search alone when the text has no "/*" (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 2.0 measured; threshold <= 10
 * - Caching: none; the editors keep a one-entry memo of their own
 */
function blockComments(text) {
  // past the last "/*" nothing can open, so the scan stops there
  const st = { s: text, i: 0, lastEnd: -1, lastOpen: text.lastIndexOf('/*'), spans: [], unclosed: -1 };
  if (st.lastOpen >= 0) tokens(st, false);
  return { spans: st.spans, unclosed: st.unclosed };
}

/* The text with every span turned to spaces, line breaks kept: every offset and line number stays where it was. */
function maskComments(text, spans) {
  const out = [];
  let at = 0;
  for (const [a, b] of spans) {
    out.push(text.slice(at, a));
    let j = a;
    for (let n = text.indexOf('\n', j); n >= 0 && n < b; n = text.indexOf('\n', j)) { out.push(' '.repeat(n - j), '\n'); j = n + 1; }
    out.push(' '.repeat(b - j));
    at = b;
  }
  out.push(text.slice(at));
  return out.join('');
}

module.exports = { blockComments, maskComments };
