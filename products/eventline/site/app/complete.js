(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../lib/keywords.js').KEYWORDS, require('../../lib/keywords.js').SERVICE_KINDS, require('./editing.js').inBlock);
  else root.EventlineComplete = factory(root.eventline.KEYWORDS, root.eventline.SERVICE_KINDS, function (text, caret) { return root.EventlineEditing.inBlock(text, caret); });
})(typeof globalThis !== 'undefined' ? globalThis : this, function (KEYWORDS, SERVICE_KINDS, inBlock) {
  'use strict';

  var MAX = 8;

  function snip(label, insert, caret) {
    return { label: label, kind: 'snippet', insert: insert, caretOffset: caret };
  }
  // caret is the index of the "|" marker in the brief's table
  var SNIPPETS = [
    snip('system', 'system  {\n  external: name (role)\n}', 7),
    snip('actor', 'actor  { auth: session }', 6),
    snip('service', 'service  { team: name }', 8),
    snip('boundary', 'boundary (id) @partition(shardKey="id")', 9),
    snip('readmodel', 'readmodel (id) = [event-name*(id)] => {\n  total: count(event-name*(id))\n}', 10),
    snip('view', 'view (id) = [event-name*(id)] => {\n  total: count(event-name*(id))\n}', 5),
    snip('context', 'context  {\n}', 8),
    snip('scenario', 'scenario "" {\n}', 10),
    snip('command', 'Actor -> (id) in Boundary(id)\non [fact-name(id)]\n  --[default]--> [\n    event-name { id }\n  ]', 9),
    snip('policy', 'policy Name = event-name { id }\n  -> worker-name -> nextCommand(id)', 7),
    snip('event', 'event event-name { id }', 6),
    snip('extension', 'extension  {\n}', 10),
  ];
  // any keyword without a template above gets a plain one, so a new keyword is offered without an edit here
  KEYWORDS.forEach(function (k) {
    if (!SNIPPETS.some(function (s) { return s.label === k.word; })) SNIPPETS.push(snip(k.word, k.word + ' ', k.word.length + 1));
  });

  /**
   * Names worth suggesting from a parsed model.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(e + c + v + b + a) where e = events, c = commands, v = read models, b = boundaries, a = actors (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function namesFrom(model) {
    if (!model) return [];
    var seen = {};
    var out = [];
    function add(label, kind) {
      if (seen[label]) return;
      seen[label] = true;
      out.push({ label: label, kind: kind });
    }
    if (model.events) model.events.forEach(function (_, name) { add(name, 'event'); });
    [['commands', 'command'], ['views', 'read model'], ['boundaries', 'boundary'], ['actors', 'actor'], ['services', 'service']].forEach(function (p) {
      (model[p[0]] || []).forEach(function (x) { add(x.name, p[1]); });
    });
    return out;
  }

  function byLabel(a, b) { return a.label < b.label ? -1 : a.label > b.label ? 1 : 0; }

  // `before` is the caret line up to the typed word: still inside a service's braces, right after `kind:`
  var KIND_VALUE = /^\s*service\s+[A-Za-z_][\w-]*\s*\{[^}]*\bkind\s*:\s*$/;

  /**
   * At a service's kind value: the kinds that start with the typed word as a result, or null when none match or nothing is typed unforced.
   * Anywhere else: undefined, so suggest goes on as usual.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = length of the caret line; four kinds to filter (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function kindValues(before, word, forced, from, to) {
    if (!KIND_VALUE.test(before)) return undefined;
    var items = SERVICE_KINDS.filter(function (k) { return k.indexOf(word) === 0; }).sort()
      .map(function (k) { return { label: k, kind: 'service kind', insert: k, caretOffset: k.length }; });
    return (word || forced) && items.length ? { from: from, to: to, items: items } : null;
  }

  /**
   * Autocomplete suggestions at the caret.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L + N log N + log B) where L = length of the caret line, N = names, B = block comments, plus one O(t) scan per edit shared through editing.js's memo (derived by reading the code)
   * - Cyclomatic Complexity (CC): 12 measured; target <= 8, over budget (the service kind branch, the block comment check and the annotation name check add 1 each)
   * - Branch Coverage: 94.7% measured; target >= 90%
   * - CRAP Score: 12.0 measured; threshold <= 10, over budget
   * - Caching: none
   */
  function suggest(o) {
    var text = o.text, caret = o.caret;
    var lineStart = text.lastIndexOf('\n', caret - 1) + 1;
    var line = text.slice(lineStart, caret);
    // a line comment or a string is read from the caret line; a block comment comes from the parser's scanner (editing.js)
    if (line.indexOf('//') >= 0 || (line.split('"').length - 1) % 2 || inBlock(text, caret)) return null;
    var from = caret;
    while (from > 0 && /[A-Za-z0-9_-]/.test(text[from - 1])) from--;
    var word = text.slice(from, caret);
    // an annotation name, @name or @ns.name, is not a statement or an element: offer nothing there (#157)
    if (/@(?:[a-z][a-z0-9-]*\.)?$/.test(text.slice(lineStart, from))) return null;
    // a kind value needs only one typed character, and offers nothing but the kinds
    var kinds = kindValues(text.slice(lineStart, from), word, o.forced, from, caret);
    if (kinds !== undefined) return kinds;
    if (word.length < 2 && !o.forced) return null;
    var w = word.toLowerCase();
    var starts = function (i) { return i.label.toLowerCase().indexOf(w) === 0; };
    var names = (o.names || []).filter(function (n) { return starts(n) && n.label !== word; })
      .sort(byLabel).map(function (n) {
        return { label: n.label, kind: n.kind, insert: n.label, caretOffset: n.label.length };
      });
    var items = names.concat(SNIPPETS.filter(starts).sort(byLabel)).slice(0, MAX);
    return items.length ? { from: from, to: caret, items: items } : null;
  }

  return { namesFrom: namesFrom, suggest: suggest, SNIPPETS: SNIPPETS };
});
