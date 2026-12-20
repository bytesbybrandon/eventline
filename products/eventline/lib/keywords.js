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
  { word: 'system', after: NAME, sample: 'system Shop {\n  slo: 99.9% uptime\n}', declares: 'system' },
  { word: 'context', after: NAME, sample: 'context Billing {\n}', declares: 'contexts' },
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
  { word: 'extension', after: String.raw`[ \t]+[\w-]+[ \t]*\{`, sample: 'extension arch {\n}', declares: 'extensionBlocks' },
  { word: 'flow', after: String.raw`[ \t]+(?!from(?![\w-]))[A-Za-z_]`, sample: 'flow Buy { go }', declares: 'flows' },
  { word: 'from', after: String.raw`\s*\[`, setup: VIEW('view', 'Cart'), sample: 'from [Cart] -> w -> go()', declares: 'policies' },
].map((k) => Object.freeze({ setup: '', asName: CMD(k.word), ...k })));

/* The values a service's `kind` may take: the check, the diagrams and editor completion all read this list. */
const SERVICE_KINDS = Object.freeze(['api', 'worker', 'scheduler', 'gateway']);

/* The pattern a highlighter uses for a line that starts a statement: group 1 is the indent, group 2 the keyword.
   The playground (via scripts/build-site.js), the docs grammar and the docs code recognizer all build from it. */
const declarationPattern = (list = KEYWORDS) => `^(\\s*)(${list.map((k) => `${k.word}(?=${k.after})`).join('|')})`;

/* The annotations eventline knows: every one the library reads, every one the language reference documents, and the free ones the docs name.
   unknown-annotation warns on any other un-namespaced name; test/annotations-known.test.js keeps the list in step with lib/. */
const ANNOTATIONS = Object.freeze(['accept', 'append', 'awaits', 'bergcache', 'cache', 'confidence', 'conflict', 'correlate', 'cost', 'dedupe', 'description', 'eventual', 'fresh', 'hotspot', 'id', 'leader', 'link', 'note', 'ops', 'optional', 'partition', 'planned', 'position', 'projection', 'query', 'replication', 'returns', 'slice', 'slo', 'source', 'split', 'state', 'story', 'strong', 'tags', 'time', 'trigger', 'update']);

module.exports = { KEYWORDS, SERVICE_KINDS, ANNOTATIONS, declarationPattern };
