'use strict';

/* Edit distance and the nearest candidate: the suggestion behind every "did you mean". Requires nothing, so a bundle can take it alone. */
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
    if (c === text || Math.abs(c.length - text.length) >= bestD) continue; // the distance is at least the difference in length
    const d = distance(text, c, bestD - 1);
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

module.exports = { distance, nearest };
