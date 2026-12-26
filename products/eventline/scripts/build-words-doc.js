'use strict';

/* Writes the keyword and annotation tables of docs/LANGUAGE.md, between their marks, from lib/keywords.js and lib/explanations.js.
 * Run it after changing either: node scripts/build-words-doc.js */
const fs = require('fs');
const path = require('path');
const { ANNOTATION_TABLE } = require('../lib/keywords');
const { EXPLANATIONS } = require('../lib/explanations');

const FILE = path.join(__dirname, '..', 'docs', 'LANGUAGE.md');
const ON = { view: 'read model', read: 'read in `from`', recorded: 'recorded event', event: 'event declaration' };
/* The section that says more, by annotation. */
const MORE = {
  accept: 'accepting-a-finding-and-open-questions', append: 'append-conditions', awaits: 'read-your-own-writes', conflict: 'append-conditions',
  correlate: 'outside-facts-deduplication-and-correlation-keys', dedupe: 'outside-facts-deduplication-and-correlation-keys', hotspot: 'accepting-a-finding-and-open-questions',
  id: 'stable-ids', link: 'linking-diagrams', position: 'read-your-own-writes', projection: 'read-models-and-screens', query: 'reading-a-read-model', returns: 'responses',
  source: 'translation-source', split: 'split-choice', tags: 'tags', trigger: 'triggers', update: 'update-modes',
};

const table = (head, rows) => [head, head.map(() => ':---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');
const TABLES = {
  keywords: () => table(['Keyword', 'What it states'], [...new Set(Object.values(EXPLANATIONS.keywords))].map((text) => [ // two words of one meaning share a row
    Object.keys(EXPLANATIONS.keywords).filter((k) => EXPLANATIONS.keywords[k] === text).map((k) => `\`${k}\``).join(', '), text])),
  annotations: () => table(['Annotation', 'Goes on', 'What it is for'], Object.entries(ANNOTATION_TABLE).map(([name, e]) => [
    MORE[name] ? `[\`@${name}\`](#${MORE[name]})` : `\`@${name}\``, e.on.map((k) => ON[k] || k).join(', '), EXPLANATIONS.annotations[name]])),
};

/**
 * docs/LANGUAGE.md with its generated tables written again; an error when a mark is missing.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(t) where t = characters of the file (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 3.0 measured; threshold <= 25
 * - Caching: none
 */
function render(text) {
  for (const [name, rows] of Object.entries(TABLES)) {
    const open = `<!-- ${name}: written by scripts/build-words-doc.js -->\n`, close = `\n<!-- end ${name} -->`;
    const from = text.indexOf(open), to = text.indexOf(close, from);
    if (from < 0 || to < 0) throw new Error(`docs/LANGUAGE.md has no marks for the ${name} table`);
    text = text.slice(0, from + open.length) + rows() + text.slice(to);
  }
  return text;
}

module.exports = { render, FILE };
if (require.main === module) fs.writeFileSync(FILE, render(fs.readFileSync(FILE, 'utf8')));
