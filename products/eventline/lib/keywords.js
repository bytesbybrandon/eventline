'use strict';

/* The words that start a top-level statement, and the text that must follow each for it to be a keyword.
   Anywhere else the word is an ordinary name, as in `service -> go()`.
   `after` is a regular-expression source used as a lookahead right after the word.
   The parser, editor completion, the playground highlighter and the docs grammar all follow these shapes;
   test/keywords.test.js fails when one of them disagrees. */
const NAME = String.raw`\s+[A-Za-z_]`;
const CMD = (w) => `${w} -> go()\n  --[default]--> [x-done { id }]`;
const VIEW = (w, name) => `${w} ${name}(id) = [x-done*(id)] => {\n  n: count(x-done*(id))\n}`;

const KEYWORDS = Object.freeze([
  { word: 'system', after: NAME, sample: 'system Shop {\n  external: stripe (payments)\n}', declares: 'system', outside: true },
  { word: 'context', after: NAME, sample: 'context Billing {\n}', declares: 'contexts', outside: true },
  { word: 'actor', after: NAME, sample: 'actor User { auth: session }', declares: 'actors' },
  { word: 'service', after: NAME, sample: 'service Mailer', declares: 'services' },
  { word: 'worker', after: String.raw`[ \t]+(?!from\s*\[)[A-Za-z_]`, sample: 'worker mailer { concurrency: 4 }', declares: 'workers' },
  { word: 'boundary', after: NAME, sample: 'boundary Cart(cartId)', declares: 'boundaries' },
  { word: 'view', after: NAME, sample: VIEW('view', 'Totals'), declares: 'views' },
  { word: 'readmodel', after: String.raw`\s+(?!from\s*\[)[A-Za-z_]`, sample: VIEW('readmodel', 'Totals'), declares: 'views' },
  { word: 'scenario', after: String.raw`\s*"`, setup: CMD('user'), sample: 'scenario "checkout" {\n}', declares: 'commands.0.scenarios' },
  { word: 'policy', after: String.raw`\s+[A-Za-z_][\w-]*\s*=(?![=>])`, sample: 'policy Fan = x-done { id }\n  -> w -> go(id)', declares: 'policies' },
  { word: 'event', after: String.raw`[ \t]+(?!from(?![\w-]))[A-Za-z_][\w-]*[ \t]*(?:\{|\/\/|\/\*|\n|$)`, sample: 'event item-added { id }', declares: 'events' },
  { word: 'every', after: String.raw`\s+\d+\s+(?:seconds?|minutes?|hours?|days?)\b`, sample: 'every 5 minutes\n  -> w -> go()', declares: 'policies' },
  { word: 'cron', after: String.raw`\s*"`, sample: 'cron "0 * * * *"\n  -> w -> go()', declares: 'policies' },
  { word: 'extension', after: String.raw`[ \t]+[\w-]+[ \t]*\{`, sample: 'extension arch {\n}', declares: 'extensionBlocks', outside: true },
  { word: 'flow', after: String.raw`[ \t]+(?!from(?![\w-]))[A-Za-z_]`, sample: 'flow Buy { go }', declares: 'flows', outside: true },
  { word: 'from', after: String.raw`\s*\[`, setup: VIEW('view', 'Cart'), sample: 'from [Cart] -> w -> go()', declares: 'policies' },
].map((k) => Object.freeze({ setup: '', asName: CMD(k.word), ...k })));

/* The values a service's `kind` may take: the check, the diagrams and editor completion all read this list. */
const SERVICE_KINDS = Object.freeze(['api', 'worker', 'scheduler', 'gateway']);
/* The parameter types editor completion offers; the parser takes any word. */
const USUAL_TYPES = Object.freeze(['text', 'number', 'id', 'datetime', 'yesno', 'list[T]']);

/* The pattern a highlighter uses for a line that starts a statement: group 1 is the indent, group 2 the keyword.
   The playground (via scripts/build-site.js), the docs grammar and the docs code recognizer all build from it. */
const declarationPattern = (list = KEYWORDS) => `^(\\s*)(${list.map((k) => `${k.word}(?=${k.after})`).join('|')})`;

/* One annotation: what it goes on, the shortest form the parser takes once the place of "|", the caret, is filled, and the fixed words of its keys,
   where `_` is the bare value. `on` holds the kernel's element names, plus `read` (a fact in from [...]) and `recorded` (an event where
   it is recorded). The parser and the rules read their allowed values from here, and editor completion offers them. */
const entry = (on, form = '', values = {}) => Object.freeze({ on: Object.freeze(on.split(' ')), form, values: Object.freeze(values) });
const MODELED = 'command view policy boundary';
const SLICED = 'command view policy';

/* Every annotation the library reads, every one the language reference documents, and the free ones the docs name.
   unknown-annotation warns on any other un-namespaced name; test/annotations-known.test.js keeps the list in step with lib/. */
const ANNOTATION_TABLE = Object.freeze({
  accept: entry(`${MODELED} worker`, '(rule="|", reason="")'),
  append: entry('command', '(|)'),
  awaits: entry('view', '(|)'),
  confidence: entry('recorded', '(level="|")', { level: ['high', 'medium', 'low'] }),
  conflict: entry('command', '(|)', { _: ['fail', 'retry=3'] }),
  correlate: entry(SLICED, '(|)'),
  dedupe: entry(SLICED, '(|)'),
  description: entry('command view', '("|")'),
  eventual: entry('read'),
  fresh: entry('read', '<|>'),
  hotspot: entry(MODELED, '("|")', { kind: ['question', 'assumption', 'request'], category: ['action', 'data', 'next', 'rule', 'example', 'view', 'who', 'time'], status: ['open', 'resolved'] }),
  id: entry(`${MODELED} event context actor service worker`, '(|)'),
  link: entry(MODELED, '(url="|")'),
  note: entry(`${MODELED} actor service worker context`, '("|")'),
  optional: entry('read'),
  planned: entry(SLICED),
  position: entry('command'),
  projection: entry('view'),
  query: entry('view', '(returns=|)', { returns: ['one', 'list', 'page'] }),
  returns: entry('command', '(|)'),
  slice: entry(SLICED, '("|")'),
  source: entry('command', '(system="|")'),
  split: entry('boundary command', '(|)', { _: ['refuse', 'accept'] }),
  state: entry(SLICED, '("|")'),
  story: entry(SLICED, '("|")'),
  strong: entry('read'),
  tags: entry('event', '(|)'),
  time: entry('boundary', '(window="|")'),
  trigger: entry('command view', '(type=|, name="")', { type: ['ui', 'endpoint', 'cli', 'agent'] }),
  update: entry('view', '(|)', { _: ['inline', 'async'] }),
});
const ANNOTATIONS = Object.freeze(Object.keys(ANNOTATION_TABLE));

module.exports = { KEYWORDS, SERVICE_KINDS, USUAL_TYPES, ANNOTATION_TABLE, ANNOTATIONS, declarationPattern };
