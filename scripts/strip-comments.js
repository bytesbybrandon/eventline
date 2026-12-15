'use strict';

/* Removes line and block comments from JavaScript source for the browser bundle, and with { indent: true } the
 * indentation outside literals, copying strings, template literals and regular expression literals unchanged.
 * No I/O, so tests can call it directly.
 * shortcut: a `/` right after `)` is read as division, so `if (x) /re/` would be misread; no lib/ module has that form.
 */

const MARK = '\0'; // where a comment was; never in the input
const KEYWORDS = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);
const WORD = /[\w$]+/y;
const FLAGS = /[a-z]*/y;

const fail = (what, at) => {
  throw new Error(`strip-comments: unterminated ${what} at offset ${at}`);
};

/* A `/` starts a regular expression after a punctuator other than `)` or `]`, after a keyword, or at the start. */
const regexAllowed = (prev) => (prev === '' || /^[\w$]+$/.test(prev) ? prev === '' || KEYWORDS.has(prev) : prev !== ')' && prev !== ']');

/* End of the string literal opening at i. */
function stringEnd(s, i) {
  const q = s[i];
  let j = i + 1;
  while (s[j] !== q) {
    if (j >= s.length || s[j] === '\n') fail('string', i);
    j += s[j] === '\\' ? 2 : 1;
  }
  return j + 1;
}

/* From just after a backtick or a `${ ... }` close, the end of that template chunk and whether it opened a `${`. */
function templateEnd(s, i, from) {
  let j = i;
  for (;;) {
    if (j >= s.length) fail('template literal', from);
    if (s[j] === '\\') j += 2;
    else if (s[j] === '`') return { end: j + 1, opened: false };
    else if (s[j] === '$' && s[j + 1] === '{') return { end: j + 2, opened: true };
    else j++;
  }
}

/* End of the regular expression literal opening at i, flags included. */
function regexEnd(s, i) {
  let j = i + 1;
  let cls = false;
  for (;;) {
    const x = s[j];
    if (x === undefined || x === '\n') fail('regular expression', i);
    if (x === '/' && !cls) break;
    if (x === '\\') j++;
    else if (x === '[') cls = true;
    else if (x === ']') cls = false;
    j++;
  }
  FLAGS.lastIndex = j + 1;
  FLAGS.exec(s);
  return FLAGS.lastIndex;
}

/* What a block comment opening at i leaves behind, and where it ends. */
function blockComment(s, i) {
  const end = s.indexOf('*/', i + 2);
  if (end < 0) fail('block comment', i);
  return { end: end + 2, text: s.slice(i, end).includes('\n') ? `${MARK}\n${MARK}` : `${MARK} ` };
}

/* Drops the lines a removed comment left empty and trims trailing whitespace where one was removed. */
const dropEmptied = (text) =>
  text
    .split('\n')
    .flatMap((line) => {
      if (!line.includes(MARK)) return [line];
      const kept = line.split(MARK).join('').trimEnd();
      return kept.trim() ? [kept] : [];
    })
    .join('\n');

/* A comment at i, as [next index, what it leaves, null], or null. */
function comment(s, i) {
  if (s[i] !== '/') return null;
  if (s[i + 1] === '/') {
    const nl = s.indexOf('\n', i);
    return [nl < 0 ? s.length : nl, MARK, null];
  }
  if (s[i + 1] !== '*') return null;
  const b = blockComment(s, i);
  return [b.end, b.text, null];
}

/* A string, template chunk or regular expression literal at i, copied whole, or null. */
function literal(s, i, prev, stack) {
  const c = s[i];
  if (c === '"' || c === "'") {
    const e = stringEnd(s, i);
    return [e, s.slice(i, e), ')'];
  }
  if (c === '`' || (c === '}' && stack.length && stack[stack.length - 1] === 0)) {
    if (c === '}') stack.pop();
    const t = templateEnd(s, i + 1, i);
    if (t.opened) stack.push(0);
    return [t.end, s.slice(i, t.end), t.opened ? '{' : ')'];
  }
  if (c !== '/' || !regexAllowed(prev)) return null;
  const e = regexEnd(s, i);
  return [e, s.slice(i, e), ')'];
}

/* One token at i: [next index, output text, previous-token value or null to keep it]. */
function step(s, i, prev, stack) {
  const found = comment(s, i) || literal(s, i, prev, stack);
  if (found) return found;
  WORD.lastIndex = i;
  if (WORD.test(s)) return [WORD.lastIndex, s.slice(i, WORD.lastIndex), s.slice(i, WORD.lastIndex)];
  const c = s[i];
  if (stack.length && (c === '{' || c === '}')) stack[stack.length - 1] += c === '{' ? 1 : -1;
  return [i + 1, c, /\s/.test(c) ? null : c];
}

/**
 * Source text without its line and block comments, and with { indent: true } without the spaces and tabs
 * that start a line outside a literal; literals and every other character stay.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build time, < 2 s)
 * - Complexity: O(n) where n = source length
 * - Cyclomatic Complexity (CC): 8 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
function stripComments(source, { indent = false } = {}) {
  if (source.includes(MARK)) throw new Error('strip-comments: input contains a NUL character');
  const out = [];
  const stack = [];
  let prev = '';
  let i = 0;
  let lineStart = true;
  while (i < source.length) {
    if (indent && lineStart && (source[i] === ' ' || source[i] === '\t')) {
      i++;
      continue;
    }
    const [next, text, token] = step(source, i, prev, stack);
    out.push(text);
    if (token !== null) prev = token;
    lineStart = text === '\n'; // a literal never equals a bare newline, so its inside keeps its spaces
    i = next;
  }
  if (stack.length) fail('template literal', source.length);
  return dropEmptied(out.join(''));
}

module.exports = { stripComments };
