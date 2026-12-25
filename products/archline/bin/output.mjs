// eventline-axi's lib/output.js as an ES module (spec 013 FR-014), since eventline-axi does not export it.
// One change: an absent cell prints as nothing in text, as it does in TOON.

const cell = (val) => {
  if (val === null || val === undefined) return '';
  const s = String(val);
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
};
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
    return [`${header}:`, ...Object.entries(data).map(([k, v]) => `  ${k}: ${v}`)].join('\n') + '\n';
  }
}
