// eventline-axi's lib/output.js as an ES module (spec 013 FR-014), since eventline-axi does not export it.
// Two changes: strings are quoted and escaped by the TOON rules (axi.md, rubric item 3), and an absent cell prints as nothing in text too.

// A string TOON would read as something else (a number, a boolean, null, a key, a list item, a quoted string) or split.
const NEEDS_QUOTES = /^$|^\s|\s$|^(?:true|false|null)$|^-|^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$|[,:"\\[\]{}\n\r\t]/i;
const ESCAPES = { '\\': '\\\\', '"': '\\"', '\n': '\\n', '\r': '\\r', '\t': '\\t' };
/**
 * One value as TOON prints it: a number, a boolean or null as itself, a string quoted and escaped when it must be.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (< 300 ms)
 * - Complexity: O(s) where s = string length
 * - Cyclomatic Complexity (CC): 5 measured by scripts/measure.js; target <= 12
 * - Branch Coverage: 100% from test/output.test.js and test/cli.test.js; target >= 80%
 * - CRAP Score: 5; threshold <= 15
 * - Caching: none
 */
export const scalar = (val) => {
  if (val === null || val === undefined || typeof val !== 'string') return String(val);
  return NEEDS_QUOTES.test(val) ? `"${val.replace(/[\\"\n\r\t]/g, (c) => ESCAPES[c])}"` : val;
};
const cell = (val) => (val === null || val === undefined ? '' : scalar(val));
const plain = (val) => (val === null || val === undefined ? '' : val);

export default class Formatter {
  constructor(format = 'toon') {
    this.format = format;
  }

  /**
   * Rows as TOON text.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(R·F) where R = rows, F = fields
   * - Cyclomatic Complexity (CC): 5 measured by scripts/measure.js; target <= 12
   * - Branch Coverage: 100% from test/output.test.js and test/cli.test.js; target >= 80%
   * - CRAP Score: 5; threshold <= 15
   * - Caching: none
   */
  toon(header, rows, fields) {
    if (!rows || rows.length === 0) return `${header}: 0 results\n`;
    const cols = fields || Object.keys(rows[0]);
    let out = `${header}[${rows.length}]{${cols.join(',')}}:\n`;
    for (const row of rows) out += '  ' + cols.map((c) => cell(row[c])).join(',') + '\n';
    return out;
  }

  /**
   * Data as indented JSON.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(z) where z = size of the data
   * - Cyclomatic Complexity (CC): 1 measured by scripts/measure.js; target <= 12
   * - Branch Coverage: 100% from test/output.test.js and test/cli.test.js; target >= 80%
   * - CRAP Score: 1; threshold <= 15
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
   * - Complexity: O(R·F) where R = rows, F = fields
   * - Cyclomatic Complexity (CC): 5 measured by scripts/measure.js; target <= 12
   * - Branch Coverage: 100% from test/output.test.js and test/cli.test.js; target >= 80%
   * - CRAP Score: 5; threshold <= 15
   * - Caching: none
   */
  text(header, rows, fields) {
    if (!rows || rows.length === 0) return `${header}: (empty)\n`;
    const cols = fields || Object.keys(rows[0]);
    let out = `${header}:\n`;
    for (const row of rows) out += cols.map((c) => `${c}: ${plain(row[c])}`).join(', ') + '\n';
    return out;
  }

  /**
   * Rows in the chosen format.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(R·F)
   * - Cyclomatic Complexity (CC): 3 measured by scripts/measure.js; target <= 12
   * - Branch Coverage: 100% from test/output.test.js and test/cli.test.js; target >= 80%
   * - CRAP Score: 3; threshold <= 15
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
   * - Complexity: O(K) where K = keys
   * - Cyclomatic Complexity (CC): 3 measured by scripts/measure.js; target <= 12
   * - Branch Coverage: 100% from test/output.test.js and test/cli.test.js; target >= 80%
   * - CRAP Score: 3; threshold <= 15
   * - Caching: none
   */
  formatObject(header, data) {
    if (this.format === 'json') return this.json(data);
    if (this.format === 'text') return this.text(header, [data]);
    return [`${header}:`, ...Object.entries(data).map(([k, v]) => `  ${k}: ${scalar(v)}`)].join('\n') + '\n';
  }
}
