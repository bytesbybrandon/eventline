/* Editing help for the model editor: indentation, Tab, bracket pairs and bracket matching.
   Each function returns an Edit { from, to, insert, selStart, selEnd } for the editor to apply, or null to let the browser act. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../lib/comments.js').blockComments);
  else root.EventlineEditing = factory(root.eventline.blockComments);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (blockComments) {
  'use strict';

  var INDENT = '  ';
  var CLOSE = { '{': '}', '[': ']', '(': ')', '"': '"' };
  var OPEN = { '}': '{', ']': '[', ')': '(' };

  function lineStart(text, p) { return text.lastIndexOf('\n', p - 1) + 1; }
  function lineEnd(text, p) { var i = text.indexOf('\n', p); return i < 0 ? text.length : i; }
  // Same rule as suggest() in complete.js: after `//` on the line is a comment, after an odd number of `"` is a string.
  function plain(prefix) { return prefix.indexOf('//') < 0 && (prefix.split('"').length - 1) % 2 === 0; }

  // The block comments of the last text seen: the parser's own scanner runs once per edit, not once per keystroke helper.
  var memoText = null;
  var memo = null;
  function comments(text) {
    if (text !== memoText) { memoText = text; memo = blockComments(text); }
    return memo;
  }

  /**
   * The block comment holding the character at p, or null.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(log B) where B = block comments, after one O(t) scan per edit shared through the memo (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: one-entry memo of blockComments by text
   */
  function blockAt(text, p) {
    var spans = comments(text).spans;
    var lo = 0;
    var hi = spans.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (spans[mid][1] <= p) lo = mid + 1; else hi = mid; }
    return lo < spans.length && spans[lo][0] <= p ? spans[lo] : null;
  }
  /* True when a caret at s sits inside a block comment: after its opener and before its close, or anywhere after an unclosed one. */
  function inBlock(text, s) {
    var b = s > 0 ? blockAt(text, s - 1) : null;
    return !!b && (s < b[1] || comments(text).unclosed === b[0]);
  }
  function isCode(text, p) { return plain(text.slice(lineStart(text, p), p)) && !blockAt(text, p); }
  function edit(from, to, insert, selStart, selEnd) {
    return { from: from, to: to, insert: insert, selStart: selStart, selEnd: selEnd === undefined ? selStart : selEnd };
  }

  /**
   * The edit for Enter: keep indent, open a block.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = length of the caret line (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function onEnter(text, s, e) {
    var ls = lineStart(text, s);
    var before = text.slice(ls, s);
    var indent = /^[ \t]*/.exec(before)[0];
    var trimmed = before.replace(/\s+$/, '');
    var last = trimmed[trimmed.length - 1];
    var opens = (last === '{' || last === '[') && isCode(text, ls + trimmed.length - 1);
    if (!opens) return edit(s, e, '\n' + indent, s + 1 + indent.length);
    var inner = '\n' + indent + INDENT;
    if (text[e] === CLOSE[last]) return edit(s, e, inner + '\n' + indent, s + inner.length);
    return edit(s, e, inner, s + inner.length);
  }

  /**
   * The edit for Tab and Shift+Tab over the selected lines.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(z) where z = characters in the selected lines (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function onTab(text, s, e, shift) {
    if (s === e && !shift) return edit(s, e, INDENT, s + INDENT.length);
    var from = lineStart(text, s);
    var lastLine = e > s && text[e - 1] === '\n' ? e - 1 : e; // a selection ending at a line start leaves that line alone
    var to = lineEnd(text, lastLine);
    var deltas = [];
    var insert = text.slice(from, to).split('\n').map(function (line) {
      if (!shift) { deltas.push(INDENT.length); return INDENT + line; }
      var cut = /^ {0,2}/.exec(line)[0].length;
      deltas.push(-cut);
      return line.slice(cut);
    }).join('\n');
    var total = deltas.reduce(function (a, b) { return a + b; }, 0);
    var selStart = Math.max(from, s + deltas[0]);
    return edit(from, to, insert, selStart, s === e ? selStart : Math.max(selStart, e + total));
  }

  /**
   * The edit for a typed bracket or quote.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L + z + log B) where L = length of the caret line, z = selection length, B = block comments, plus one O(t) scan per edit shared through the memo (derived by reading the code)
   * - Cyclomatic Complexity (CC): 17 measured; target <= 8, over budget
   * - Branch Coverage: 87.5% measured; target >= 90%
   * - CRAP Score: 17.6 measured; threshold <= 10, over budget
   * - Caching: none
   */
  function onType(text, s, e, ch) {
    var ls = lineStart(text, s);
    var prefix = text.slice(ls, s);
    if (ch === '"' && s === e && text[s] === '"' && prefix.indexOf('//') < 0 && !plain(prefix)) return edit(s, s, '', s + 1); // step over the closing quote
    if (!plain(prefix) || inBlock(text, s)) return null;
    if (OPEN[ch]) {
      if (s === e && text[s] === ch) return edit(s, s, '', s + 1);
      if (ch !== ')' && s === e && /^[ \t]*$/.test(prefix)) {
        var indent = prefix.length >= INDENT.length ? prefix.slice(0, prefix.length - INDENT.length) : '';
        return edit(ls, s, indent + ch, ls + indent.length + 1);
      }
      return null;
    }
    if (!CLOSE[ch]) return null;
    if (s !== e) return edit(s, e, ch + text.slice(s, e) + CLOSE[ch], s + 1, e + 1);
    return edit(s, e, ch + CLOSE[ch], s + 1);
  }

  /**
   * The edit for Backspace between a bracket pair.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L + log B) where L = length of the caret line, B = block comments, plus one O(t) scan per edit shared through the memo (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 85.7% measured; target >= 90%
   * - CRAP Score: 6.2 measured; threshold <= 10
   * - Caching: none
   */
  function onBackspace(text, s, e) {
    if (s !== e || s === 0) return null;
    var ch = text[s - 1];
    if (!CLOSE[ch] || text[s] !== CLOSE[ch] || !isCode(text, s - 1)) return null;
    return edit(s - 1, s + 1, '', s - 1);
  }

  /**
   * The bracket matching the one at the caret.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(n·(L + log B)) where n = characters scanned to the partner, L = line length (isCode slices the line per bracket), B = block comments; budget O(n) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 11 measured; target <= 8, over budget
   * - Branch Coverage: 94% measured; target >= 90%
   * - CRAP Score: 11.0 measured; threshold <= 10, over budget
   * - Caching: none
   */
  function matchBracket(text, caret) {
    var at = [caret - 1, caret].filter(function (p) {
      return p >= 0 && p < text.length && (CLOSE[text[p]] || OPEN[text[p]]) && text[p] !== '"' && isCode(text, p);
    })[0];
    if (at === undefined) return null;
    var ch = text[at];
    var forward = !!CLOSE[ch];
    var partner = forward ? CLOSE[ch] : OPEN[ch];
    var step = forward ? 1 : -1;
    var depth = 0;
    for (var p = at; p >= 0 && p < text.length; p += step) {
      if (text[p] !== ch && text[p] !== partner) continue;
      if (!isCode(text, p)) continue;
      depth += text[p] === ch ? 1 : -1;
      if (depth === 0) return [at, p];
    }
    return null;
  }

  /**
   * The edit that turns text into next as one change: only the span between their common prefix and common suffix is replaced,
   * so the browser's undo restores it in one step without the whole model being typed again (#30, the Format action).
   * The caret keeps its line number and column, clamped to the new line.
   * shortcut: a line number, not the statement, is kept, so a caret below a collapsed blank-line run moves down a line; map by content if that matters.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms, one Format press)
   * - Complexity: O(t) where t = characters of the longer text (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 target; target <= 12
   * - Branch Coverage: >= 80% target
   * - CRAP Score: <= 15 target
   * - Caching: none
   */
  function replaceAll(text, next, caret) {
    var max = Math.min(text.length, next.length);
    var a = 0;
    while (a < max && text[a] === next[a]) a++;
    var b = 0;
    while (b < max - a && text[text.length - 1 - b] === next[next.length - 1 - b]) b++;
    var line = text.slice(0, caret).split('\n').length - 1;
    var col = caret - lineStart(text, caret);
    var at = 0;
    for (var n = 0; n < line; n++) { var nl = next.indexOf('\n', at); if (nl < 0) break; at = nl + 1; }
    return edit(a, text.length - b, next.slice(a, next.length - b), Math.min(at + col, lineEnd(next, at)));
  }

  return { INDENT: INDENT, comments: comments, inBlock: inBlock, replaceAll: replaceAll, onEnter: onEnter, onTab: onTab, onType: onType, onBackspace: onBackspace, matchBracket: matchBracket };
});
