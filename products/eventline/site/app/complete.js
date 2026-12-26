(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../../lib/keywords.js'), require('./editing.js').comments, require('./editing.js').inBlock);
  else root.EventlineComplete = factory(root.eventline, function (text) { return root.EventlineEditing.comments(text); }, function (text, caret) { return root.EventlineEditing.inBlock(text, caret); });
})(typeof globalThis !== 'undefined' ? globalThis : this, function (words, comments, inBlock) {
  'use strict';

  var KEYWORDS = words.KEYWORDS, SERVICE_KINDS = words.SERVICE_KINDS, ANNOTATIONS = words.ANNOTATION_TABLE;
  var MAX = 8;

  function snip(label, insert, caret) {
    return { label: label, kind: 'snippet', insert: insert, caretOffset: caret };
  }
  // caret is the index of the "|" marker in the brief's table
  var SNIPPETS = [
    snip('system', 'system  {\n  external: name (role)\n}', 7),
    snip('actor', 'actor  { auth: session }', 6),
    snip('service', 'service  { team: name }', 8),
    snip('boundary', 'boundary (id)', 9),
    snip('readmodel', 'readmodel (id) = [event-name*(id)] => {\n  total: count(event-name*(id))\n}', 10),
    snip('view', 'view (id) = [event-name*(id)] => {\n  total: count(event-name*(id))\n}', 5),
    snip('context', 'context  {\n}', 8),
    snip('scenario', 'scenario "" {\n}', 10),
    snip('command', 'Actor -> (id) in Boundary(id)\non [fact-name(id)]\n  --[default]--> [\n    event-name { id }\n  ]', 9),
    snip('policy', 'policy Name = event-name { id }\n  -> worker-name -> nextCommand(id)', 7),
    snip('event', 'event event-name { id }', 6),
    snip('extension', 'extension  {\n}', 10),
  ];
  var OUTSIDE = Object.create(null); // by keyword: what the parser takes only outside a context
  // any keyword without a template above gets a plain one, so a new keyword is offered without an edit here
  KEYWORDS.forEach(function (k) {
    OUTSIDE[k.word] = k.outside;
    if (!SNIPPETS.some(function (s) { return s.label === k.word; })) SNIPPETS.push(snip(k.word, k.word + ' ', k.word.length + 1));
  });

  /* ---------------------------------------------------------------- the statement around the caret */

  var HEAD = new RegExp('^\\s*(' + KEYWORDS.map(function (k) { return k.word + '(?=' + k.after + ')'; }).join('|') + ')');
  var ATTRIBUTE = /^\s*[a-z][a-z-]*[ \t]*:/;
  var FROM = /^\s*from\s*\[/;
  var CLAUSE = /^\s*(?:on\s*\[|in\s+[A-Za-z_]|reject\s)/;
  var ARROWED = /^\s*[A-Za-z_][\w-]*\s*(?:->|\{|--?\[|@)/;
  // a command or policy that has an outcome: a list, a refusal, or a worker's command
  var OUTCOME = /->\s*(?:\[[\s\S]*\]|reject\s+\w+|[\w-]+\s*->\s*[\w.-]+\s*\([\s\S]*\))\s*$/;
  var REACTS = /^(?:|policy|every|cron|from)$/;
  var BRACKET = /"(?:[^"\\]|\\.)*"?|\/\/|[([{\])}]/g;

  var blank = function (text) { return text.replace(/[^\n]/g, ' '); };
  var masked = { text: null, out: null }; // the last text read, with its block comments as spaces

  /**
   * The text with its block comments as spaces, every offset kept.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(t) where t = characters (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 2.0 measured; threshold <= 10
   * - Caching: the last text read
   */
  function uncommented(text) {
    if (text === masked.text) return masked.out;
    var at = 0, out = [];
    comments(text).spans.forEach(function (s) {
      out.push(text.slice(at, s[0]), blank(text.slice(s[0], s[1])));
      at = s[1];
    });
    masked = { text: text, out: out.join('') + text.slice(at) };
    return masked.out;
  }

  /* Inside brackets // opens a comment only after a space or an opener, as in the parser, so an address is no comment. */
  function opensComment(text, i, depth) { return !depth || i === 0 || /[\s({[,]/.test(text[i - 1]); }

  /**
   * How many brackets are open after a line that starts with `depth` open; below 0 when it closes its context.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function depthAfter(line, depth) {
    BRACKET.lastIndex = 0;
    for (var m; (m = BRACKET.exec(line));) {
      if (m[0] === '//') { if (opensComment(line, m.index, depth)) break; }
      else if (/[([{]/.test(m[0][0])) depth++;
      else if (m[0][0] !== '"') depth--;
    }
    return depth;
  }

  /**
   * The statement's keyword, 'attribute' for a context's own line, or ''.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function wordOf(st, line) {
    var head = HEAD.exec(line);
    return head ? head[1] : st.context && ATTRIBUTE.test(line) ? 'attribute' : '';
  }

  /* The open statement still has a bracket or a scenario to close, or a context's "{" to come. */
  function unfinished(st) { return st.depth > 0 || st.open.word === 'context' || (st.open.word === 'scenario' && !st.open.closed); }

  /**
   * Whether a line deeper than the open statement can start another: after a command or policy that has an outcome, or by its look.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the open statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function follows(st, line) {
    if (st.open.closed) return true;
    if (!REACTS.test(st.open.word)) return HEAD.test(line) || ARROWED.test(line);
    return OUTCOME.test(st.text.slice(st.open.start, st.at).replace(/\/\/[^\n]*/g, ''));
  }

  /* An event of a list that is not indented, such as `went { id }`: no arrow on its line, and none starts the next. */
  function isListed(st, line) {
    return !/->|--?\[/.test(line) && !/^\s*(?:->|--?\[|from\b)/.test(st.text.slice(st.at + line.length + 1));
  }

  /**
   * With a bracket still open, a line starts a statement only when it reads like one and is no deeper than the open one.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function recovers(st, line, indent) {
    return indent <= st.open.indent && !FROM.test(line) && !CLAUSE.test(line) && (HEAD.test(line) || (ARROWED.test(line) && !isListed(st, line)));
  }

  /**
   * Whether a line starts a statement, given the one that is open.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length; O(s) for the open statement when a line is deeper than it (derived by reading the code)
   * - Cyclomatic Complexity (CC): 7 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 7.0 measured; threshold <= 10
   * - Caching: none
   */
  function begins(st, line, indent) {
    if (!st.open) return /[A-Za-z_]/.test(line[indent]);
    if (unfinished(st)) return recovers(st, line, indent);
    if (!/[A-Za-z_]/.test(line[indent]) || CLAUSE.test(line)) return false;
    return (indent <= st.open.indent && !FROM.test(line)) || follows(st, line);
  }

  /* The line's first "{" that is not in a string or a comment, or -1. */
  function braceAt(line) {
    BRACKET.lastIndex = 0;
    for (var m; (m = BRACKET.exec(line)) && m[0] !== '//';) if (m[0] === '{') return m.index;
    return -1;
  }

  function endOpen(st, at) {
    if (st.open) st.open.end = at;
    st.open = null; st.depth = 0;
  }

  /**
   * After a context's "{": its members follow, on this line or the next.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function enterContext(st, line) {
    var i = braceAt(line);
    if (i < 0) return;
    st.context = /^context\s+([\w-]+)/.exec(st.text.slice(st.open.start, st.at + i))[1]; // its name may be on the line above
    endOpen(st, st.at + i + 1);
    if (line.slice(i + 1).trim()) readLine(st, line.slice(0, i + 1).replace(/./g, ' ') + line.slice(i + 1));
  }

  /**
   * Counts the line's brackets, unless its text is free: an attribute's value, or a scenario's lines.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 7 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 7.0 measured; threshold <= 10
   * - Caching: none
   */
  function readBody(st, line) {
    var word = st.open ? st.open.word : '';
    if (word === 'context') { enterContext(st, line); return; }
    if (word === 'scenario') { st.open.closed = line.trim() === '}'; return; }
    if (word === 'attribute') return;
    st.depth = depthAfter(line, st.depth);
    if (st.depth < 0 && st.context) { endOpen(st, st.at + line.lastIndexOf('}')); st.context = null; }
    st.depth = Math.max(0, st.depth); // a closer whose opener is not typed yet belongs to the open statement
  }

  /**
   * Whether a line's closing bracket ends the context it is in.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function leavesContext(st, line, indent) {
    if (!st.context || line[indent] !== '}') return false;
    return !st.open || indent < st.open.indent || !unfinished(st);
  }

  /**
   * Reads one line: it closes the context, starts a statement, or goes on with the open one.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function readLine(st, line) {
    var indent = line.search(/\S/);
    if (indent < 0) return;
    if (leavesContext(st, line, indent)) { endOpen(st, st.at); st.context = null; return; }
    if (begins(st, line, indent)) {
      endOpen(st, st.at);
      var before = st.all[st.all.length - 1];
      st.open = { start: st.at + indent, end: st.text.length, indent: indent, word: wordOf(st, line), context: st.context, closed: false, before: before };
      if (before) before.next = st.open;
      st.all.push(st.open);
    }
    readBody(st, line);
  }

  /**
   * The caret's line as if its first word were typed already, when the caret stands where that word goes.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function asTyped(line, col) {
    if (col < 0 || col > line.length || line.slice(0, col).trim() || !/^(?:\s|$)/.test(line.slice(col))) return line;
    return /^\s*(?:$|->|\{)/.test(line.slice(col)) ? line.slice(0, col) + 'x' + line.slice(col + 1) : line;
  }

  /**
   * The statement around the caret: { start, end, word, context, before, next }, or null outside every statement.
   * `word` is its keyword, 'attribute' for a context's own line, or ''; `before` and `next` are its neighbours.
   * A bracket left open ends where a line no deeper starts a statement, so one missing bracket does not spoil the rest.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(t) where t = characters, one pass over the lines (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function statementAt(text, caret) {
    var t = uncommented(text);
    var st = { text: t, at: 0, all: [], open: null, depth: 0, context: null };
    t.split('\n').forEach(function (line) {
      readLine(st, asTyped(line, caret - st.at));
      st.at += line.length + 1;
    });
    var i = st.all.length - 1;
    while (i >= 0 && st.all[i].start > caret) i--;
    return i >= 0 && caret <= st.all[i].end ? st.all[i] : null;
  }

  /* ---------------------------------------------------------------- the place of the caret */

  var TOKEN = /"(?:[^"\\\n]|\\.)*"?|\/\/|@[A-Za-z][\w-]*(?:\.[\w-]+)?|--?\[|\]-?->|->|=>|[A-Za-z_]\w*(?:-\w+)*|\d[\w.]*|[^\s\w]/g;
  var isWord = function (t) { return /^[A-Za-z_]/.test(t); };
  var last = function (f, n) { return f.item[f.item.length - (n || 1)]; };
  // actor -> name( ... ): a command, told from a policy by the bracket after its name
  var isCommand = function (f) { return f.item[1] === '->' && f.item[3] === ')'; };
  // a table looked up by a word of the text, so a name such as constructor finds nothing
  var table = function (o) { return Object.assign(Object.create(null), o); };
  var LISTS = table({ on: 'facts', '=': 'facts', from: 'reads', '-->': 'recorded', '->': 'recorded', given: 'recorded', then: 'recorded' });
  var BLOCKS = { flow: 'steps', service: 'service', '': 'fields' };

  /**
   * What a "(" of the statement itself holds: a command's or read model's parameters, or its boundary's arguments.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function argsOf(f, word) {
    if (word) return /^(?:view|readmodel)$/.test(word) ? 'params' : undefined;
    return f.item.length === 3 ? 'params' : f.item[4] === 'in' ? 'keys' : undefined;
  }

  /* Right after `key=` of an annotation. */
  function inValue(f) { return f.what === 'annotation' && f.item.length === 2 && last(f) === '='; }

  /* What an opening bracket holds, by the frame it opens in. A frame that is not here holds nothing completion knows. */
  var OPENS = {
    top: function (f, open, word) {
      if (open === '[') return LISTS[last(f)];
      if (open === '{') return word || f.item.length === 1 ? BLOCKS[word] : undefined;
      return open === '(' ? argsOf(f, word) : 'guard';
    },
    facts: function (f, open) { return open === '(' ? 'args' : undefined; },
    reads: function (f, open) { return open === '(' ? 'args' : undefined; },
    args: function () { return 'args'; },
    recorded: function (f, open) { return open === '{' ? 'fields' : undefined; },
    params: function (f, open) { return open === '[' && last(f, 2) === ':' ? 'types' : undefined; },
    guard: function () { return 'guard'; },
  };

  /* The event or read model a bracket belongs to: the name before it, also from inside sorted( ). */
  function ownerOf(f) { return f.what === 'top' ? last(f) : f.what === 'args' ? f.of : f.item[0]; }

  /**
   * Opens the frame of a bracket.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function push(st, open) {
    var f = st.frame, opens = !f.note && OPENS[f.what];
    st.frame = {
      note: '', name: f.note, // the annotation a bracket belongs to
      what: f.note ? 'annotation' : opens && opens(f, open, st.word),
      item: [], up: f, of: ownerOf(f), tags: f.what === 'facts' && !st.word, nested: f.what === 'guard',
    };
    f.note = '';
  }

  /**
   * Closes the open frame; the one around it reads on after the bracket.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function pop(st, close) {
    var f = st.frame;
    if (!f.up) return;
    st.frame = f.up;
    if (f.what !== 'annotation') f.up.item.push(close.length > 1 ? '-->' : close);
  }

  /**
   * An event or read model the statement reads, with its alias and whether it is a list.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 8 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 8.0 measured; threshold <= 10
   * - Caching: none
   */
  function noteFact(st, t) {
    var f = st.frame, fact = st.facts[st.facts.length - 1];
    if (!/^(?:facts|reads)$/.test(f.what)) return;
    if (!f.item.length) { if (isWord(t)) st.facts.push({ name: t, alias: null, many: false, on: f.what === 'facts' }); return; }
    if (!fact) return; // a star or an alias with no name before it
    if (last(f) === '.') fact.name += '.' + t; // Context.View, as a guard writes it
    else if (t === '*') fact.many = true;
    else if (last(f) === 'as') fact.alias = t;
  }

  /**
   * Reads one token onto the open frame.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function readToken(st, t) {
    if (/[([{]$/.test(t)) return push(st, t);
    if (/^[\])}]/.test(t)) return pop(st, t);
    if (t[0] === '@') { st.frame.note = t.slice(1); st.noted = true; return; }
    st.frame.note = '';
    if (t === ',' && st.frame.up) { st.frame.item = []; return; }
    noteFact(st, t);
    st.frame.item.push(t);
  }

  var UNCLOSED = /^"(?!(?:[^"\\]|\\.)*"$)/;
  /**
   * A quote just opened after `key=` holds that key's value, and one that opens @slice( or a namespaced annotation a name; any other open string is free text.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function quotedValue(st, t) {
    var f = st.frame;
    if (t !== '"') return null;
    if (/^slice$|\./.test(f.name) && !f.item.length) f.item.push(t);
    return inValue(f) || last(f) === t ? st : null;
  }

  /**
   * The frames open at the end of a statement's text, or null when that end is in a string or a comment.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 7 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 7.0 measured; threshold <= 10
   * - Caching: none
   */
  function frameAt(text, word) {
    var st = { word: word, frame: { what: 'top', item: [], up: null, note: '' }, facts: [], noted: false };
    TOKEN.lastIndex = 0;
    for (var m; (m = TOKEN.exec(text));) {
      var t = m[0];
      if (t === '//' && opensComment(text, m.index, st.frame.up)) {
        var eol = text.indexOf('\n', m.index);
        if (eol < 0) return null;
        TOKEN.lastIndex = eol;
      } else if (!UNCLOSED.test(t)) readToken(st, t);
      else if (TOKEN.lastIndex === text.length) return quotedValue(st, t);
    }
    return st;
  }

  /**
   * After an arrow: a command's name after a worker, a worker after what a policy reacts to; `actor ->` names a new command.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function afterArrow(f) {
    if (f.item.length === 2) return 'arrow';
    if (isCommand(f)) return null;
    return last(f) === '->' && isWord(last(f, 2)) && /^--?>$/.test(last(f, 3)) ? 'command' : 'worker';
  }

  /* What goes between two brackets or commas, by frame: the place when nothing of the item is written yet. */
  var EMPTY = { annotation: 'annotation key', facts: 'event', recorded: 'event', reads: 'read model', args: 'parameter', keys: 'parameter', fields: 'field', steps: 'step', types: 'type', guard: 'guard' };
  /* What goes after a word or an arrow of the statement itself. */
  var arrow = function (f, st) { return REACTS.test(st.word) ? afterArrow(f) : null; };
  var AFTER = table({
    '->': arrow, '-->': arrow,
    reject: function (f) { return last(f, 2) === '-->' && isCommand(f) ? 'refusal' : null; },
    in: function (f, st) { return f.item.length === 5 && isCommand(f) && !st.noted ? 'boundary' : null; },
  });
  /* After these an annotation takes one more name: a tag's "#", the next response and the event of a shape. */
  var GOES_ON = table({ append: /^#$/, returns: /^(?:\||from)$/ });
  /* What goes after something of the item is written. */
  var PLACES = {
    top: function (f, st) {
      var t = last(f);
      if (!t) return st.word ? null : 'start';
      return AFTER[t] ? AFTER[t](f, st) : null;
    },
    args: function (f) { return last(f) === '#' ? (f.tags ? 'tag' : null) : f.item[0] === '#' && last(f) === ':' ? 'parameter' : null; },
    params: function (f) { return last(f) === ':' ? 'type' : null; },
    service: function (f) { return last(f, 2) === 'kind' && last(f) === ':' ? 'service kind' : null; },
    annotation: function (f) {
      if (last(f) === '"' || (f.name === 'trigger' && inValue(f) && f.item[0] === 'name')) return 'annotation name';
      if (inValue(f)) return 'annotation value';
      return GOES_ON[f.name] && GOES_ON[f.name].test(last(f)) ? 'annotation key' : null;
    },
    guard: function (f) { return /^[!<>=&|+*/%-]$/.test(last(f)) ? 'guard' : null; },
  };

  /**
   * The place at the end of the open frame.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function placeOf(st) {
    var f = st.frame;
    if (f.note) return null;
    if (!f.item.length && EMPTY[f.what]) return EMPTY[f.what];
    return PLACES[f.what] ? PLACES[f.what](f, st) : null;
  }

  /**
   * A scenario's given, then and `then reject` lines; the rest of it is free text.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(L) where L = line length (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function stepPlace(line) {
    if (/^\s*then\s+reject\s+$/.test(line)) return { place: 'refusal' };
    var st = /^\s*(?:given|then)\s*\[/.test(line) && frameAt(line, 'scenario');
    return st ? { place: placeOf(st), frame: st.frame, facts: [] } : { place: null };
  }

  /**
   * policy Name = ...: the rest reads as the statement it names.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function afterPolicyName(text) {
    var m = /^policy\s+[\w-]+\s*=\s*/.exec(text);
    if (!m) return { text: text, word: undefined };
    var rest = text.slice(m[0].length), head = HEAD.exec(rest);
    return { text: rest, word: head ? head[1] : '' };
  }

  /**
   * The place at the end of a statement's text, by the statement's kind.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 8 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 8.0 measured; threshold <= 10
   * - Caching: none
   */
  function placeIn(s, text) {
    if (s.word === 'attribute') return { place: /^publishes[ \t]*:(?:.*,)?\s*$/.test(text) ? 'published' : null };
    if (s.word === 'scenario') return stepPlace(text.slice(text.lastIndexOf('\n') + 1));
    var rest = afterPolicyName(text);
    var st = frameAt(rest.text, rest.word === undefined ? s.word : rest.word);
    if (!st) return { place: null };
    var place = placeOf(st);
    return { place: place === 'start' && rest.word === '' ? 'trigger' : place, frame: st.frame, facts: st.facts };
  }

  var ELEMENTS = table({ view: 'view', readmodel: 'view', policy: 'policy', every: 'policy', cron: 'policy', from: 'policy', boundary: 'boundary', event: 'event', context: 'context', actor: 'actor', service: 'service', worker: 'worker' });
  var has = function (f, t) { return f.item.indexOf(t) >= 0; };
  /* Where the parser takes an annotation on a statement: after a command's boundary and before its on, from or first branch, before a policy's own from and arrow, after the rest. */
  var READY = table({
    command: function (f, word, after) { return last(f) === ')' && !/^\s*in\s/.test(after) && !has(f, 'on') && !has(f, 'from') && !has(f, '-->'); },
    policy: function (f, word, after) {
      if (has(f, '->') || has(f, '-->') || /^\s*\{/.test(after)) return false;
      return word === 'from' ? last(f) === ']' : !has(f, 'from');
    },
    view: function (f) { return last(f) === '}' && has(f, '=>'); },
    boundary: function (f) { return last(f) === ')'; },
  });

  /**
   * The kind of element a statement declares so far.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function kindAt(f, word) {
    if (word) return ELEMENTS[word];
    if (isCommand(f)) return 'command';
    return f.item.length && !(f.item[0] in OUTSIDE) ? 'policy' : null; // a keyword with no name yet starts no policy
  }

  /**
   * That kind where the parser takes an annotation on it, or null.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(i) where i = tokens of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function elementAt(f, word, after) {
    var on = kindAt(f, word);
    if (!on) return null;
    var ready = READY[on] ? READY[on](f, word, after) : on === 'context' || !/^\s*\{/.test(after); // its block comes first
    return ready ? on : null;
  }

  /**
   * What an annotation written here goes on: an element, a fact in from [...] or an event where it is recorded; null where it goes nowhere.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(i) where i = tokens of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 8 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 8.0 measured; threshold <= 10
   * - Caching: none
   */
  function annotated(st, after) {
    var f = st.frame;
    if (f.what === 'top') return elementAt(f, st.word, after);
    if (!f.item.length || has(f, 'as') || st.word === 'scenario' || /^\s*[({]/.test(after)) return null;
    return f.what === 'reads' ? 'read' : f.what === 'recorded' ? 'recorded' : null;
  }

  /**
   * The place after an "@": the frame it stands in and what it goes on.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function annotationIn(s, text, after) {
    if (/^(?:attribute|scenario)$/.test(s.word)) return { place: null };
    var rest = afterPolicyName(text);
    var st = frameAt(rest.text, rest.word === undefined ? s.word : rest.word);
    var on = st && annotated(st, after);
    return { place: on ? 'annotation' : null, on: on, frame: st && st.frame, facts: [] };
  }

  var DOTTED = { boundary: 1, 'read model': 1, command: 1, step: 1 };

  /* The text without the context's name before its last dot, with that name; null after any other dot. */
  function undotted(before) {
    var dot = /(?:^|[^\w.@-])([A-Za-z_][\w-]*)\.$/.exec(before);
    if (dot) return { text: before.slice(0, -dot[1].length - 1), context: dot[1] };
    return /\.$/.test(before) ? null : { text: before, context: null };
  }

  /* The statement at the caret, unless what is typed there is in a block comment or a number. */
  function statementTyped(text, caret, typed) {
    return inBlock(text, caret) || /^[\d-]/.test(typed) ? null : statementAt(text, caret);
  }

  /**
   * The place of the caret: { place, from, typed, statement, qualifier, frame, facts }; place is null where nothing belongs or it is not known.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(t) for statementAt, then O(s) where s = characters of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function placeAt(text, caret) {
    var typed = /[\w-]*$/.exec(text.slice(Math.max(0, caret - 200), caret))[0];
    var out = { place: null, from: caret - typed.length, typed: typed };
    var s = statementTyped(text, caret, typed);
    if (!s) return out;
    var before = uncommented(text).slice(s.start, out.from);
    var note = /@((?:[a-z][\w-]*\.)?)$/.exec(before); // a namespace is part of the name typed
    if (note) {
      out.from -= note[1].length; out.typed = note[1] + typed;
      return Object.assign(out, annotationIn(s, before.slice(0, note.index), text.slice(caret)), { statement: s });
    }
    var u = undotted(before);
    if (!u) return out;
    var p = placeIn(s, u.text);
    if (u.context && !DOTTED[p.place]) return out;
    return Object.assign(out, p, { statement: s, qualifier: u.context });
  }

  /* ---------------------------------------------------------------- the names of a model */

  /* Adds a name once per kind; a name several contexts define keeps each context. */
  function namer() {
    var seen = table(), out = [];
    function add(kind, label, context, more) {
      var key = kind + ':' + label, n = seen[key];
      if (!label) return;
      if (!n) { n = seen[key] = Object.assign({ label: label, kind: kind, contexts: [], by: table() }, more); out.push(n); }
      if (n.contexts.indexOf(context || null) >= 0) return;
      n.contexts.push(context || null);
      n.by[context || ''] = more; // each context's own line and keys
    }
    return { add: add, out: out };
  }
  var fieldNames = function (list) { return (list || []).map(function (f) { return f.name; }); };

  /**
   * Events, with the contexts that record them.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(e + r) where e = events and r = recordings (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function addEvents(add, model) {
    var views = table();
    (model.views || []).forEach(function (v) { views[v.name] = true; });
    (model.events || new Map()).forEach(function (e, name) {
      if (views[name]) return; // a read model listed in on [...] by mistake is no event
      var d = e.declared || {};
      (e.emittedBy && e.emittedBy.length ? e.emittedBy : [{}]).forEach(function (by) {
        add('event', name, by.context, { line: d.line, fields: fieldNames(e.fields), tags: fieldNames(d.tags) });
      });
    });
  }

  /**
   * Named policies, and the workers their rules run.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(p) where p = policy rules (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 2.0 measured; threshold <= 10
   * - Caching: none
   */
  function addPolicies(add, model) {
    (model.policies || []).forEach(function (p) {
      add('policy', p.name, p.context, { line: p.line });
      p.rules.forEach(function (r) { add('worker', r.worker, null, {}); });
    });
  }

  /**
   * Refusals and parameter types in use.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(b + p) where b = branches and p = parameters (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function addCommandParts(add, model) {
    (model.commands || []).concat(model.views || []).forEach(function (c) {
      (c.branches || []).forEach(function (b) { add('refusal', b.reject, null, {}); });
      (c.paramDefs || []).forEach(function (p) { add('type', p.type, null, {}); });
    });
  }

  /**
   * The commands a read model can await: those that return a position (the unknown-await rule).
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(b) where b = branches (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 2.0 measured; threshold <= 10
   * - Caching: none
   */
  function addAwaited(add, model) {
    (model.commands || []).forEach(function (c) {
      var records = c.always || (c.branches || []).some(function (b) { return b.emits && b.emits.length; });
      if (c.position && records) add('command with @position', c.name, c.context, { line: c.line });
    });
  }

  /* The namespaced annotations the model writes, by what they go on (FR-023). */
  function addNamespaced(add, on, x) {
    (x.namespaced || []).forEach(function (a) { add('@' + on, a.namespace + '.' + a.name, null, { brackets: a.raw !== null }); });
  }

  var LISTED = [['commands', 'command'], ['views', 'read model'], ['boundaries', 'boundary'], ['actors', 'actor'], ['services', 'service'], ['workers', 'worker']];

  /**
   * Names worth suggesting from a parsed model, once per kind and name, with the line that declares each and its keys or fields.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(m) where m = elements, recordings and parameters of the model (derived by reading the code)
   * - Cyclomatic Complexity (CC): 2 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 2.0 measured; threshold <= 10
   * - Caching: none
   */
  function namesFrom(model) {
    if (!model) return [];
    var names = namer();
    addEvents(names.add, model);
    LISTED.forEach(function (p) {
      (model[p[0]] || []).forEach(function (x) { names.add(p[1], x.name, x.context, { line: x.line, keys: x.params }); });
    });
    [['commands', 'command'], ['views', 'view'], ['policies', 'policy'], ['boundaries', 'boundary'], ['declarations', 'event'], ['contexts', 'context'], ['actors', 'actor'], ['services', 'service'], ['workers', 'worker']].forEach(function (p) {
      (model[p[0]] || []).forEach(function (x) { addNamespaced(names.add, p[1], x); });
    });
    addPolicies(names.add, model);
    addCommandParts(names.add, model);
    addAwaited(names.add, model);
    return names.out;
  }

  var kept = { text: null, names: null }; // the names of the last text read without its caret's statement

  function tryNames(parse, text) {
    try { return namesFrom(parse(text)); } catch (e) { return null; }
  }

  /**
   * A statement with the scenarios that check it: they mean nothing without it.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(c) where c = scenarios after the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function endWithScenarios(s) {
    while (s.next && s.next.word === 'scenario') s = s.next;
    return s.end;
  }

  /**
   * The names to complete from while a statement is half typed: the whole text's, else those of the text without the statement
   * at the caret, else `last`'s, the last model that parsed. The app passes its own parser.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: at most two parses, O(t) each where t = characters (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: the names of the last text read without its caret statement
   */
  function namesAt(o) {
    var whole = tryNames(o.parse, o.text);
    var s = !whole && statementAt(o.text, o.caret);
    if (!s) return whole || namesFrom(o.last);
    var end = endWithScenarios(s);
    var rest = o.text.slice(0, s.start) + blank(o.text.slice(s.start, end)) + o.text.slice(end);
    if (rest !== kept.text) kept = { text: rest, names: tryNames(o.parse, rest) };
    return kept.names || namesFrom(o.last);
  }

  /* ---------------------------------------------------------------- what each place offers */

  var TYPES = words.USUAL_TYPES;
  var byLabel = function (a, b) { return a.label < b.label ? -1 : a.label > b.label ? 1 : 0; };
  var option = function (label, kind) { return { label: label, kind: kind, insert: label, caretOffset: label.length }; };
  var firstWords = function (text) {
    return text.split(',').map(function (p) { return (/[A-Za-z_][\w-]*/.exec(p) || [''])[0]; }).filter(Boolean);
  };

  /* The names of some kinds, sorted; `keyed` writes a name's keys after it unless a bracket is there already. */
  function named(kinds, keyed) {
    return function (c) {
      return c.names.filter(function (n) { return kinds.indexOf(n.kind) >= 0; }).reduce(function (out, n) {
        reachable(c, n).forEach(function (r) {
          var its = (n.by && n.by[r.context || '']) || n;
          var keys = keyed && !/^[\w-]*\s*\(/.test(c.after) ? '(' + its.keys.join(', ').replace(/\?/g, '') + ')' : '';
          var o = option(r.label + keys, its.line ? n.kind + ', line ' + its.line : n.kind);
          o.name = n.label;
          out.push(o);
        });
        return out;
      }, []).sort(byLabel);
    };
  }

  /**
   * How a name is written from here: bare, or Context.Name when other contexts each define it.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(x) where x = contexts that define the name (derived by reading the code)
   * - Cyclomatic Complexity (CC): 8 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 8.0 measured; threshold <= 10
   * - Caching: none
   */
  function reachable(c, n) {
    var contexts = n.contexts || [null], here = c.statement.context || null;
    if (c.qualifier) return contexts.indexOf(c.qualifier) >= 0 ? [{ label: n.label, context: c.qualifier }] : [];
    if (contexts.indexOf(here) >= 0) return [{ label: n.label, context: here }];
    if (n.kind === 'event' || contexts.length < 2) return [{ label: n.label, context: contexts[0] }];
    return contexts.map(function (x) { return { label: x ? x + '.' + n.label : n.label, context: x }; }); // the bare name is the top level's
  }

  /**
   * The parameters of the caret's own command or read model, read from its text.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function parameters(c) {
    if (/^\s*\(/.test(c.after)) return []; // a call such as sorted(...) is there already
    var m = /^(?:[\w-]+\s*->\s*|(?:readmodel|view)\s+)[\w-]+\s*\(([^()]*)/.exec(c.own);
    return m ? firstWords(m[1]).map(function (p) { return option(p, 'parameter'); }) : [];
  }

  /**
   * An event's fields, then the parameters, without those its brackets hold already.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(N + f) where N = names and f = fields of the event (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function fields(c) {
    var event = c.frame.of;
    var known = c.names.filter(function (n) { return n.kind === 'event' && n.label === event; })[0];
    var rest = /^[^{}]*/.exec(c.after)[0];
    var open = c.text.slice(0, c.from), at = open.lastIndexOf('{');
    var written = firstWords(open.slice(at + 1)).concat(firstWords(rest.slice(rest.indexOf(',') + 1 || rest.length)));
    return (known ? known.fields : []).map(function (f) { return option(f, 'field of ' + event); })
      .concat(parameters(c)).filter(function (o) { return written.indexOf(o.label) < 0; });
  }

  /**
   * always stands once in a command, beside another branch, and records events.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function takesAlways(c) {
    return isCommand({ item: c.frame.up.item }) && !/\[\s*always\s*\]/.test(c.own) && c.own.match(/-\[/g).length > 1
      && !/^[^\]]*\]-*>\s*(?:reject\b|\[\s*\])/.test(c.after);
  }

  /**
   * default and always, in a guard that holds nothing else.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function guardWords(c) {
    if (c.frame.nested || c.frame.item.length || !/^[ \t]*(?:\]|\n|$)/.test(c.after)) return [];
    var out = /\[\s*default\s*\]/.test(c.own) ? [] : [option('default', 'guard')];
    return takesAlways(c) ? out.concat(option('always', 'guard')) : out;
  }

  /**
   * What a guard can test: the facts read, the parameters, then default and always.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(f + p) where f = facts read and p = parameters (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  function guards(c) {
    return c.facts.map(function (f) {
      var name = f.alias || f.name;
      var o = option(f.many && !c.frame.nested ? 'count(' + name + ')' : name, f.alias ? 'alias of ' + f.name : 'read here');
      o.name = name;
      return o;
    }).concat(parameters(c), guardWords(c));
  }

  /**
   * The event's tags.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(N) where N = names (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  function tags(c) {
    return c.names.filter(function (n) { return n.kind === 'event' && n.label === c.frame.of; }).reduce(function (out, n) {
      return out.concat(n.tags.map(function (t) { return option(t, 'tag of ' + n.label); }));
    }, []);
  }

  /**
   * The refusals of the model and of the statement itself, without the one being typed.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s + N log N) where s = characters of the statement and N = names (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  function refusals(c) {
    var out = named(['refusal'])(c);
    c.own.replace(/\breject\s+([A-Za-z_]\w*)/g, function (m, code, i) {
      if (c.statement.start + i + m.length - code.length !== c.from) out.push(option(code, 'refusal'));
    });
    return out;
  }

  function types(c) { return TYPES.map(function (t) { return option(t, 'type'); }).concat(named(['type'])(c)); }

  /**
   * A flow step names one thing, so a name that means two is left out.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(k) where k = commands, read models and policies (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  function steps(c) {
    var all = named(['command', 'read model', 'policy'])(c), times = table();
    all.forEach(function (o) { times[o.name] = (times[o.name] || 0) + 1; });
    return all.filter(function (o) { return times[o.name] === 1; });
  }

  /**
   * Templates, where the line holds nothing else: a scenario only after what it checks, one system, and no context in a context.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(k) where k = templates (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function templates(c) {
    if (c.after.split('\n')[0].trim()) return [];
    var s = c.statement, before = s.before;
    var checks = before && (/^(?:view|readmodel|scenario)$/.test(before.word) || (!before.word && /^[\w-]+\s*->\s*[\w-]+\s*\(/.test(c.text.slice(before.start, before.end))));
    return SNIPPETS.filter(function (t) {
      if (t.label === 'scenario' || (s.next && s.next.word === 'scenario')) return checks && t.label === 'scenario';
      if (t.label === 'system' && /^\s*system\s+[A-Za-z_]/m.test(c.text)) return false;
      return !(s.context && OUTSIDE[t.label]);
    }).sort(byLabel);
  }

  /* What may be written more than once on one element. */
  var REPEATS = { accept: 1, correlate: 1, dedupe: 1, hotspot: 1, link: 1, note: 1, trigger: 1 };
  /**
   * Whether the statement cannot take this annotation: a boundary states its commands' split, and tags are fields of the event.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(i) where i = tokens of the statement before the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function refused(c, name) {
    if (name === 'split') return c.on === 'command' && c.frame.item[4] === 'in';
    return name === 'tags' && c.frame.item.indexOf('}') < 0;
  }

  /* `Name @` starts a policy only when the name is an event's; after an actor or an outside system comes a command. */
  function startsCommand(c) {
    return c.on === 'policy' && c.frame.item.length === 1 && !c.names.some(function (n) { return n.kind === 'event' && n.label === c.frame.item[0]; });
  }

  /**
   * The annotations already written on what the caret's goes on: the statement's own, or those of its fact or event.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function writtenNotes(c) {
    var at = c.from - c.statement.start - 1, own = c.own;
    if (c.on === 'read' || c.on === 'recorded') own = /[^,[]*$/.exec(own.slice(0, at))[0] + /^[^,\]]*/.exec(own.slice(at + 1 + c.typed.length))[0];
    else own = own.slice(0, at) + own.slice(at + 1 + c.typed.length);
    return own.match(/@[\w-]+(?:\.[\w-]+)?/g) || [];
  }

  /**
   * One annotation as an option: its name and its form, or the name alone before a bracket its form has too.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function noteOption(c, name, form, kind) {
    var open = (/^[(<]/.exec(c.after) || [''])[0];
    if (open && open !== form[0]) return null;
    var at = open ? -1 : form.indexOf('|');
    var o = option(name, kind);
    if (at >= 0) { o.insert = name + form.replace('|', ''); o.caretOffset = name.length + at; }
    return o;
  }

  /**
   * The table's annotations for this place, then the app's extensions, then the namespaced ones the model already uses.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(a + N) where a = annotations and N = names (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function annotations(c) {
    if (startsCommand(c)) return [];
    var written = writtenNotes(c);
    var out = Object.keys(ANNOTATIONS).filter(function (n) {
      return ANNOTATIONS[n].on.indexOf(c.on) >= 0 && !refused(c, n) && (REPEATS[n] || written.indexOf('@' + n) < 0);
    }).map(function (n) { return noteOption(c, n, ANNOTATIONS[n].form, 'annotation'); });
    (c.extensions || []).forEach(function (e) { if (e.on.indexOf(c.on) >= 0) out.push(Object.assign(noteOption(c, e.namespace + '.' + e.name, e.form, 'annotation') || {}, { about: e.about })); });
    c.names.forEach(function (n) { if (n.kind === '@' + c.on) out.push(noteOption(c, n.label, n.brackets ? '(|)' : '', 'used in this model')); });
    var seen = table();
    return out.filter(function (o) { return o && o.label && !seen[o.label] && (seen[o.label] = true); });
  }

  var KEY = /[A-Za-z]\w*=/g;

  /* A command's refusal codes that have no text in this annotation yet. */
  function untold(c) {
    return (c.own.match(/\breject\s+[A-Za-z_]\w*/g) || []).map(function (r) { return r.split(/\s+/)[1]; })
      .filter(function (r) { return c.own.indexOf(r + '=') < 0; })
      .map(function (r) { return Object.assign(option(r, 'refusal'), { insert: r + '=""', caretOffset: r.length + 2 }); });
  }

  /* The screens the model's triggers name. */
  function screens(c) {
    return (uncommented(c.text).match(/@trigger\([^)]*\)/g) || []).filter(function (t) { return /\btype\s*=\s*"?ui\b/.test(t); })
      .map(function (t) { return (/\bname\s*=\s*"([^"]*)"/.exec(t) || [])[1]; }).filter(Boolean)
      .map(function (n) { return option(n, 'screen'); }).sort(byLabel);
  }

  /* What an extension's annotation takes, when its list is not fixed words (FR-022). */
  var FILLS = table({ refusals: untold, parameters: notInside(parameters), screens: screens });

  function extensionOf(c, name) {
    return (c.extensions || []).filter(function (x) { return x.namespace + '.' + x.name === name; })[0] || {};
  }

  /**
   * What an annotation of an extension the app passed in takes.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(e + s) where e = extensions and s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function extensionValues(c, name) {
    var e = extensionOf(c, name);
    if (Array.isArray(e.values)) return e.values.map(function (v) { return option(v, 'value of @' + name); });
    return FILLS[e.values] ? FILLS[e.values](c) : [];
  }

  /* What the caret's annotation holds, and what follows it in its statement: a command's own on [...] and branches. */
  function insideNote(c) { return /[^(]*$/.exec(c.text.slice(0, c.from))[0] + /^[^)]*/.exec(c.after)[0]; }
  function afterNote(c) { return c.own.slice(c.from + c.typed.length - c.statement.start).replace(/^[^)\n]*\)?/, ''); }

  /**
   * What @append can name: the tags, aliases and events the command reads in on [...], and its boundary (the unknown-append-item rule).
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement after the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function appendable(c) {
    var text = afterNote(c), st = frameAt(text), head = c.frame.up.item, times = table();
    var facts = (st ? st.facts : []).filter(function (f) { return f.on; });
    var tag = c.text[c.from - 1] === '#';
    var out = (text.match(/#[A-Za-z_][\w-]*(?=\s*:)/g) || []).map(function (t) { return Object.assign(option(tag ? t.slice(1) : t, 'tag read here'), { name: t.slice(1) }); });
    if (tag) return out;
    facts.forEach(function (f) { times[f.alias] = (times[f.alias] || 0) + 1; });
    facts.forEach(function (f) { if (f.alias && times[f.alias] === 1) out.push(option(f.alias, 'alias of ' + f.name)); });
    facts.forEach(function (f) { if (!times[f.name]) out.push(option(f.name, 'read here')); });
    return head[4] === 'in' ? out.concat(option(head[6] === '.' ? head[7] : head[5], 'boundary')) : out;
  }

  /**
   * What @returns can name: the events the command's own branches record (the unknown-return rule).
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement after the caret (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 3.0 measured; threshold <= 10
   * - Caching: none
   */
  function returnable(c) {
    if (/^\s*\{/.test(c.after)) return []; // the name of a shape
    return (afterNote(c).match(/\]-?->\s*\[[^\]]*/g) || []).reduce(function (out, list) {
      return out.concat(firstWords(list.replace(/^[^[]*\[/, '').replace(/\{[^}]*\}|\([^)]*\)/g, '')));
    }, []).map(function (e) { return option(e, 'recorded here'); });
  }

  /* Names not in the brackets already: the parser refuses one written twice in @awaits. */
  function notInside(source) {
    return function (c) {
      var there = insideNote(c).split(',').map(function (x) { return x.trim(); });
      return source(c).filter(function (o) { return there.indexOf(o.label) < 0; });
    };
  }
  var MODEL_NAMES = table({ awaits: notInside(named(['command with @position'])), append: notInside(appendable), returns: returnable });

  /**
   * The screens or slices the model names already, or what an extension takes, where one of them goes between quotes.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(t) where t = characters (derived by reading the code)
   * - Cyclomatic Complexity (CC): 7 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 7.0 measured; threshold <= 10
   * - Caching: none
   */
  function noteNames(c) {
    if (c.frame.name === 'trigger') return c.text[c.from - 1] === '"' && /\btype\s*=\s*"?ui\b/.test(insideNote(c)) ? screens(c) : [];
    if (c.frame.name !== 'slice') return extensionOf(c, c.frame.name).values === 'screens' ? screens(c) : [];
    return (uncommented(c.text).match(/@slice\(\s*"[^"\n]+(?=")/g) || []).map(function (t) { return option(t.slice(t.indexOf('"') + 1), 'slice'); }).sort(byLabel);
  }

  /**
   * The bare values of an annotation, or its keys that are not written yet.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(s) where s = characters of the statement (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 5.0 measured; threshold <= 10
   * - Caching: none
   */
  function noteKeys(c) {
    var name = c.frame.name, a = table(ANNOTATIONS)[name];
    if (!a) return extensionValues(c, name);
    if (MODEL_NAMES[name]) return MODEL_NAMES[name](c);
    var keyed = /^\s*=/.test(c.after); // the word before an "=" is a key, so only a value written as one fits
    if (a.values._) return a.values._.filter(function (v) { return !keyed || v.indexOf('=') > 0; }).map(function (v) { return option(keyed ? v.split('=')[0] : v, 'value of @' + name); });
    var inside = insideNote(c), seen = table();
    return (a.form.match(KEY) || []).concat(Object.keys(a.values).map(function (k) { return k + '='; })).filter(function (k) {
      return !seen[k] && (seen[k] = true) && inside.indexOf(k) < 0;
    }).map(function (k) {
      var o = option(k, 'key of @' + name);
      return keyed ? Object.assign(o, { insert: k.slice(0, -1), caretOffset: k.length - 1 }) : o;
    });
  }

  /**
   * The fixed words of the key before the caret, or the rules @accept can name, where the app passes them.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(r) where r = rules (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function noteValues(c) {
    if (c.frame.name === 'accept' && c.frame.item[0] === 'rule') return (c.rules || []).map(function (r) { return Object.assign(option(r.id, 'rule'), { about: r.title }); });
    var a = table(ANNOTATIONS)[c.frame.name], key = c.frame.item[0];
    return ((a && table(a.values)[key]) || []).map(function (v) { return option(v, 'value of ' + key); });
  }

  /* One entry per place: what it offers, in order. */
  var SOURCES = {
    start: function (c) { return named(['actor', 'service', 'event'])(c).concat(templates(c)); },
    // `name ->` starts a policy when the name is an event; after an actor it names a new command
    arrow: function (c) {
      var is = function (kind) { return c.names.some(function (n) { return n.kind === kind && n.label === c.frame.item[0]; }); };
      return is('event') && !is('actor') && !is('service') ? named(['worker', 'service'])(c) : [];
    },
    event: named(['event']),
    trigger: function (c) { return /^\s*(?:$|[\n{@]|--?[>\[]|from\b)/.test(c.after) ? named(['event'])(c) : []; },
    published: function (c) {
      return named(['event'])(Object.assign({}, c, { names: c.names.filter(function (n) { return n.contexts.indexOf(c.statement.context) >= 0; }) }));
    },
    'read model': named(['read model']),
    boundary: named(['boundary'], true),
    command: named(['command'], true),
    worker: named(['worker', 'service']),
    step: steps,
    parameter: parameters,
    field: fields,
    tag: tags,
    annotation: annotations,
    'annotation key': noteKeys,
    'annotation value': noteValues,
    'annotation name': noteNames,
    guard: guards,
    refusal: refusals,
    type: types,
    'service kind': function () { return SERVICE_KINDS.map(function (k) { return option(k, 'service kind'); }).sort(byLabel); },
  };
  var FIXED = { 'service kind': 1, annotation: 1, 'annotation key': 1, 'annotation value': 1, 'annotation name': 1 }; // every value is offered, at once
  var ALL = { 'service kind': 1, type: 1, annotation: 1, 'annotation key': 1, 'annotation value': 1 }; // short lists that are never cut
  // places where the typed word may be a name nothing has yet, so Enter must not swap in one that exists
  var FRESH = { start: 1, event: 1, trigger: 1, published: 1, refusal: 1, type: 1, field: 1, worker: 1, arrow: 1, 'annotation name': 1 };

  /**
   * The options that go on from the typed word, each text once.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(o) where o = options of the place (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 1.0 measured; threshold <= 10
   * - Caching: none
   */
  function matching(options, typed) {
    var w = typed.toLowerCase(), seen = table();
    return options.filter(function (o) {
      var fits = o.label.toLowerCase().indexOf(w) === 0 || (o.name || '').toLowerCase().indexOf(w) === 0;
      if (!fits || o.label === typed || o.name === typed || seen[o.insert]) return false;
      return (seen[o.insert] = true);
    });
  }

  // text in plain words, where a name's word says nothing: strings, comments, guards and a context's own lines
  var PROSE = /"(?:[^"\\\n]|\\.)*"|\/\/.*|--?\[[^\]\n]*\]|^[ \t]*[a-z][a-z-]*[ \t]*:.*/gm;

  /**
   * Whether the typed word is a whole name already: Enter then ends the line, and does not swap in a longer name that starts the same.
   * The word counts only when it stands elsewhere too, because names read from the text hold the half-typed one.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(o + t) where o = options of the place and t = characters (derived by reading the code)
   * - Cyclomatic Complexity (CC): 4 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 4.0 measured; threshold <= 10
   * - Caching: none
   */
  function finished(options, typed, text) {
    if (!typed || !options.some(function (o) { return o.label === typed || o.name === typed; })) return false;
    return (text.replace(PROSE, '').match(new RegExp('(?:^|[^\\w-])' + typed.replace(/[^\w-]/g, '\\$&') + '(?![\\w-])', 'g')) || []).length > 1;
  }

  /* The option with its sentence, when there is one: an extension's own, a keyword's or an annotation's. */
  function explained(p, it, about) {
    var from = about && { annotation: about.annotations, start: about.keywords }[p.place];
    var text = it.about || (from && /^(?:snippet|annotation)$/.test(it.kind) && table(from)[it.label]);
    return text ? Object.assign({}, it, { about: text }) : it;
  }

  /**
   * Whether a list opens: in a known place, once a word is begun, on Ctrl+Space, or at once where every value is known.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(1) (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 8
   * - Branch Coverage: 100% measured; target >= 90%
   * - CRAP Score: 6.0 measured; threshold <= 10
   * - Caching: none
   */
  function opens(p, forced) {
    if (!p.place || (DOTTED[p.place] && /^[\w-]*\./.test(p.after))) return false; // before a dot stands a context's name
    return !!(p.typed || forced || FIXED[p.place]);
  }

  /**
   * Autocomplete suggestions at the caret: what its place takes, or null. `names` is a list from namesFrom, or a function that gives one,
   * called only where names can be offered. `about` is the library's EXPLANATIONS, once the app has them, and `extensions` the
   * annotations of other tools, and `rules` the library's RULES for @accept. `fresh` says the typed word may be a new name: Enter then accepts only an option the arrows chose.
   *
   * # Performance & Risk Budget
   * - Tier: P0 (edit loop: parse + check + board < 50 ms at 30 kB)
   * - Complexity: O(t + N log N) where t = characters and N = names (derived by reading the code)
   * - Cyclomatic Complexity (CC): 8 measured; target <= 8
   * - Branch Coverage: 93.3% measured; target >= 90%
   * - CRAP Score: 8.0 measured; threshold <= 10
   * - Caching: none beyond namesAt
   */
  function suggest(o) {
    var p = placeAt(o.text, o.caret);
    p.text = o.text;
    p.after = o.text.slice(o.caret);
    if (!opens(p, o.forced)) return null;
    p.extensions = o.extensions;
    p.rules = o.rules;
    p.own = uncommented(o.text).slice(p.statement.start, p.statement.end).replace(/\/\/[^\n]*/g, blank);
    p.names = (typeof o.names === 'function' ? o.names() : o.names) || [];
    var options = SOURCES[p.place](p);
    if (!o.forced && finished(options, p.typed, o.text)) return null;
    var items = matching(options, p.typed).slice(0, ALL[p.place] ? Infinity : MAX).map(function (it) { return explained(p, it, o.about); });
    return items.length ? { from: p.from, to: o.caret, items: items, fresh: !!FRESH[p.place] } : null;
  }

  return { statementAt: statementAt, placeAt: placeAt, namesFrom: namesFrom, namesAt: namesAt, suggest: suggest, SNIPPETS: SNIPPETS };
});
