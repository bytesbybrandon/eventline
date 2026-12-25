'use strict';

// A string TOON would read as something else (a number, a boolean, null, a key, a list item, a quoted string) or split; the same test as archline-axi.
const NEEDS_QUOTES = /^$|^\s|\s$|^(?:true|false|null)$|^-|^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$|[,:"\\[\]{}\n\r\t]/i;
const ESCAPES = { '\\': '\\\\', '"': '\\"', '\n': '\\n', '\r': '\\r', '\t': '\\t' };

/**
 * One value as TOON prints it: a number, a boolean or null as itself, a string quoted and escaped when it must be.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(s) where s = string length (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 derived by reading the code; target <= 12
 * - Branch Coverage: 100% from test/toon-output.test.js; target >= 80%
 * - CRAP Score: 3.0 derived; threshold <= 15
 * - Caching: none
 */
function scalar(val) {
  if (typeof val !== 'string') return String(val);
  return NEEDS_QUOTES.test(val) ? `"${val.replace(/[\\"\n\r\t]/g, (c) => ESCAPES[c])}"` : val;
}

// A table cell: an absent or empty value is a bare empty cell, which TOON reads as "".
const cell = (val) => (val === null || val === undefined || val === '' ? '' : scalar(val));

class Formatter {
  constructor(format = 'toon') {
    this.format = format;
  }

  /**
   * Rows as TOON text.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(R·F) where R = rows, F = fields (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 12
   * - Branch Coverage: 50% measured; target >= 80%
   * - CRAP Score: 8.1 measured; threshold <= 15
   * - Caching: none
   */
  toon(header, rows, fields) {
    if (!rows || rows.length === 0) {
      return `${header}: 0 results\n`;
    }
    const cols = fields || Object.keys(rows[0]);
    let out = `${header}[${rows.length}]{${cols.join(',')}}:\n`;
    for (const row of rows) {
      out += '  ' + cols.map(c => cell(row[c])).join(',') + '\n';
    }
    return out;
  }

  /**
   * Data as indented JSON.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(z) where z = size of the data (derived by reading the code)
   * - Cyclomatic Complexity (CC): 1 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 1.0 measured; threshold <= 15
   * - Caching: none
   */
  json(data) {
    return JSON.stringify(data, null, 2) + '\n';
  }

  /**
   * Rows as plain text.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(R·F) where R = rows, F = fields (derived by reading the code)
   * - Cyclomatic Complexity (CC): 5 measured; target <= 12
   * - Branch Coverage: 50% measured; target >= 80%
   * - CRAP Score: 8.1 measured; threshold <= 15
   * - Caching: none
   */
  text(header, rows, fields) {
    if (!rows || rows.length === 0) return `${header}: (empty)\n`;
    const cols = fields || Object.keys(rows[0]);
    let out = `${header}:\n`;
    for (const row of rows) {
      out += cols.map(c => `${c}: ${row[c]}`).join(', ') + '\n';
    }
    return out;
  }

  /**
   * Rows in the chosen format.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(R·F) where R = rows, F = fields (derived by reading the code)
   * - Cyclomatic Complexity (CC): 3 measured; target <= 12
   * - Branch Coverage: 100% measured; target >= 80%
   * - CRAP Score: 3.0 measured; threshold <= 15
   * - Caching: none
   */
  formatOutput(header, rows, fields) {
    switch (this.format) {
      case 'json': return this.json(rows);
      case 'text': return this.text(header, rows, fields);
      default: return this.toon(header, rows, fields);
    }
  }

  /**
   * One object in the chosen format.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(K) where K = keys (derived by reading the code)
   * - Cyclomatic Complexity (CC): 6 measured; target <= 12
   * - Branch Coverage: 88.9% measured; target >= 80%
   * - CRAP Score: 6.0 measured; threshold <= 15
   * - Caching: none
   */
  formatObject(header, data) {
    if (this.format === 'json') return this.json(data);
    if (this.format === 'text') return this.text(header, [data]);
    const lines = [`${header}:`];
    for (const [k, v] of Object.entries(data)) {
      // an array is a TOON inline list, key[N]: a,b
      lines.push(Array.isArray(v) ? `  ${k}[${v.length}]:${v.length ? ' ' + v.map(scalar).join(',') : ''}` : `  ${k}: ${scalar(v)}`);
    }
    return lines.join('\n') + '\n';
  }
}

module.exports = Formatter;
module.exports.scalar = scalar;
// Next-step hints as a TOON list: help[N]: then one "  - " line each.
module.exports.hints = (lines) => [`help[${lines.length}]:`, ...lines.map((l) => `  - ${scalar(l)}`)];
