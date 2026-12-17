'use strict';

/* Wording helpers for the kernel's messages. */
const KIND_WORDS = {
  command: ['command', 'commands'],
  view: ['read model', 'read models'],
  policy: ['policy', 'policies'],
  boundary: ['boundary', 'boundaries'],
  event: ['event', 'events'],
  context: ['context', 'contexts'],
  actor: ['actor', 'actors'],
  service: ['service', 'services'],
  worker: ['worker', 'workers'],
};
const COUNTS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

const kindWord = (kind) => KIND_WORDS[kind][0];
const kindPlural = (kind) => KIND_WORDS[kind][1];
const article = (word) => `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
const count = (n) => COUNTS[n] || String(n);
/* "a", "a and b", "a, b and c". */
const list = (xs, last = 'and') => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${last} ${xs[xs.length - 1]}`);

/* Levenshtein distance, giving up once every cell of a row is over max. */
function distance(a, b, max) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (row[j] < low) low = row[j];
    }
    if (low > max) return max + 1;
    prev = row;
  }
  return prev[b.length];
}

/* The closest candidate within distance 2, ties to the first given; undefined when none. */
function nearest(text, candidates) {
  let best;
  let bestD = 3;
  for (const c of candidates) {
    if (c === text) continue;
    const d = distance(text, c, 2);
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

module.exports = { KIND_WORDS, kindWord, kindPlural, article, count, list, distance, nearest };
