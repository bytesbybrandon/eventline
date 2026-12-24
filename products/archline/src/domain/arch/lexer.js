// .arch text: one statement per line, a { ... } block may span lines. // and /* */ comments work as in eventline.
const PUNCT = new Set(['{', '}', ':', ';', ',']);

/**
 * Splits .arch text into words, quoted names, punctuation and line breaks, skipping comments and reporting unclosed ones.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), one pass over the characters of the text
 * - Cyclomatic Complexity (CC): 27 measured; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 27.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function tokenize(text) {
  const s = String(text);
  const tokens = [];
  const errors = [];
  let i = 0;
  let line = 1;
  while (i < s.length) {
    const c = s[i];
    if (c === '\n') { tokens.push({ t: 'nl', line }); line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (s.startsWith('//', i)) { while (i < s.length && s[i] !== '\n') i++; continue; }
    if (s.startsWith('/*', i)) {
      // A block comment reads as a space; its line breaks are kept, so it can't join two statements.
      const start = line;
      const end = s.indexOf('*/', i + 2);
      const stop = end < 0 ? s.length : end + 2;
      for (let j = i; j < stop; j++) if (s[j] === '\n') { tokens.push({ t: 'nl', line }); line++; }
      if (end < 0) errors.push({ line: start, message: 'This /* comment is never closed with */' });
      i = stop;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let v = '';
      while (j < s.length && s[j] !== '"' && s[j] !== '\n') {
        if (s[j] === '\\' && j + 1 < s.length && s[j + 1] !== '\n') { v += s[j + 1]; j += 2; } else v += s[j++];
      }
      if (s[j] !== '"') { errors.push({ line, message: 'This quoted name is never closed with "' }); i = j; continue; }
      tokens.push({ t: 'str', v, line });
      i = j + 1;
      continue;
    }
    if (PUNCT.has(c)) { tokens.push({ t: c, line }); i++; continue; }
    let j = i;
    while (j < s.length && !/\s/.test(s[j]) && !PUNCT.has(s[j]) && s[j] !== '"' && !s.startsWith('//', j) && !s.startsWith('/*', j)) j++;
    tokens.push({ t: 'word', v: s.slice(i, j), line });
    i = j;
  }
  return { tokens, errors };
}

/**
 * Groups tokens into statements. Line breaks end a statement except inside a block.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(L), one pass over the tokens
 * - Cyclomatic Complexity (CC): 10 measured; target <= 8, over target
 * - Branch Coverage: 92.9% measured; target >= 90%
 * - CRAP Score: 10.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function statements(text) {
  const { tokens, errors } = tokenize(text);
  const out = [];
  let cur = null;
  let depth = 0;
  for (const tk of tokens) {
    if (tk.t === 'nl' && depth === 0) { if (cur) { out.push(cur); cur = null; } continue; }
    if (!cur) {
      if (tk.t === 'nl') continue;
      cur = { line: tk.line, endLine: tk.line, tokens: [] };
    }
    if (tk.t === '{') depth++;
    if (tk.t === '}') depth = Math.max(0, depth - 1);
    cur.tokens.push(tk);
    cur.endLine = tk.line;
  }
  if (cur) out.push(cur);
  return { statements: out, errors };
}

/**
 * Whether a token is a name: a word or a quoted string.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
export const isName = (t) => Boolean(t) && (t.t === 'word' || t.t === 'str');
/**
 * A token as written in a message: its text, or its punctuation.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 3.0 measured; threshold <= 10
 * - Caching: none
 */
const show = (t) => (t.t === 'word' || t.t === 'str' ? t.v : t.t);

/**
 * A comma-separated list of names.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(w) where w = tokens
 * - Cyclomatic Complexity (CC): 7 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 7.0 measured; threshold <= 10
 * - Caching: none
 */
export function list(tokens) {
  const values = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (i % 2 === 0) {
      if (!isName(t)) return { ok: false, message: `Expected a name, found "${show(t)}"` };
      values.push(t.v);
    } else if (t.t !== ',') return { ok: false, message: `Separate names with commas, found "${show(t)}"` };
  }
  if (tokens.length && tokens.length % 2 === 0) return { ok: false, message: 'A list cannot end with a comma' };
  return { ok: true, value: values };
}

/**
 * Reads a block entry, a key and a comma-separated list of names.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(w) where w = tokens of the entry
 * - Cyclomatic Complexity (CC): 5 measured; target <= 8
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 5.0 measured; threshold <= 10
 * - Caching: none
 */
function entryOf(tokens) {
  if (tokens[0].t !== 'word' || tokens[1]?.t !== ':') return { ok: false, message: 'A block holds key: value pairs, such as services: A, B' };
  const values = list(tokens.slice(2));
  return values.ok ? { ok: true, key: tokens[0].v, values: values.value } : values;
}

/**
 * keyword, the words after it, and the block's key: value pairs.
 *
 * # Performance & Risk Budget
 * - Tier: P0 (edit loop < 50 ms at 10x)
 * - Complexity: O(w) where w = tokens of the statement, a few passes
 * - Cyclomatic Complexity (CC): 14 measured, its callbacks at most 2; target <= 8, over target
 * - Branch Coverage: 100% measured; target >= 90%
 * - CRAP Score: 14.0 measured; threshold <= 10, over threshold
 * - Caching: none
 */
export function shape(stmt) {
  const toks = stmt.tokens;
  const at = { line: stmt.line, endLine: stmt.endLine };
  const fail = (message) => ({ ok: false, message, ...at });
  if (toks[0].t !== 'word') return fail(`A statement starts with a keyword, not "${show(toks[0])}"`);
  const open = toks.findIndex((t) => t.t === '{');
  const head = open < 0 ? toks : toks.slice(0, open);
  if (head.some((t) => t.t === '}')) return fail('This } has no { to close');
  let block = null;
  if (open >= 0) {
    const close = toks.findIndex((t, i) => i > open && t.t === '}');
    if (close < 0) return fail('This { block is never closed with }');
    if (toks.slice(open + 1, close).some((t) => t.t === '{')) return fail('Blocks cannot be nested');
    if (toks.slice(close + 1).some((t) => t.t !== 'nl')) return fail('Nothing can follow the } that closes a block');
    block = new Map();
    let entry = [];
    for (const t of [...toks.slice(open + 1, close), { t: ';' }]) {
      if (t.t !== ';' && t.t !== 'nl') { entry.push(t); continue; }
      if (entry.length) {
        const e = entryOf(entry);
        if (!e.ok) return fail(e.message);
        if (block.has(e.key)) return fail(`${e.key} is written twice in this block`);
        block.set(e.key, e.values);
      }
      entry = [];
    }
  }
  return { ok: true, keyword: head[0].v, args: head.slice(1), block, ...at };
}
