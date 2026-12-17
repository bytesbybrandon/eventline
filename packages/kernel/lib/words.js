'use strict';

/* Wording helpers for the kernel's messages. */
const { distance, nearest } = require('./nearest');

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

module.exports = { KIND_WORDS, kindWord, kindPlural, article, count, list, distance, nearest };
