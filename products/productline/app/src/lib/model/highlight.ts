// eventline's editor highlighting, ported from products/eventline/site/playground.js with the same output (spec 074 FR-021, research R3);
// test/highlight.test.ts compares it with the original on every example line.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TOKEN = /([@#][A-Za-z_][\w-]*(?:\.[A-Za-z_][\w-]*)?)|("(?:[^"\\]|\\.)*")|(->\s*)([A-Za-z_]\w*)(?=\()|(\b[a-z][a-z0-9]*(?:-[a-z0-9]+)+\*?(?![\w-]*\s*:))|(\bon(?=\s*\[)|\bfrom(?=\s*\[)|\bin(?=\s+[A-Z])|\b(?:default|always|reject)\b)/g;
const HEAD = /^(\s*)(system(?=\s+[A-Za-z_])|context(?=\s+[A-Za-z_])|actor(?=\s+[A-Za-z_])|service(?=\s+[A-Za-z_])|worker(?=[ \t]+(?!from\s*\[)[A-Za-z_])|boundary(?=\s+[A-Za-z_])|view(?=\s+[A-Za-z_])|readmodel(?=\s+(?!from\s*\[)[A-Za-z_])|scenario(?=\s*")|policy(?=\s+[A-Za-z_][\w-]*\s*=(?![=>]))|event(?=[ \t]+(?!from(?![\w-]))[A-Za-z_][\w-]*[ \t]*(?:\{|\/\/|\/\*|\n|$))|every(?=\s+\d+\s+(?:seconds?|minutes?|hours?|days?)\b)|cron(?=\s*")|extension(?=[ \t]+[\w-]+[ \t]*\{)|flow(?=[ \t]+(?!from(?![\w-]))[A-Za-z_])|from(?=\s*\[))/;
// The line's code and its line comment, the first // outside a string; the original's loop, split out of hlLine.
function splitComment(line: string): [string, string] {
  for (let i = 0, q = false; i < line.length; i++) {
    if (line[i] === '"') q = !q;
    else if (!q && line[i] === '/' && line[i + 1] === '/') return [line.slice(0, i), line.slice(i)];
  }
  return [line, ''];
}

/**
 * The HTML of one line: keyword, annotation, string, command, event and comment spans.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs for every line on every key)
 * - Complexity: O(L) where L = line length
 * - Cyclomatic Complexity (CC): 8 measured with ESLint's complexity rule, and 6 in splitComment; target <= 12
 * - Branch Coverage: every branch on the examples in test/highlight.test.ts; target >= 70%
 * - CRAP Score: 10.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function hlLine(line: string): string {
  const [code, cm] = splitComment(line);
  let out = ''; let last = 0;
  const head = HEAD.exec(code);
  let from = 0;
  if (head) { out += esc(head[1]) + '<span class="t-kw">' + head[2] + '</span>'; from = head[0].length; last = from; }
  TOKEN.lastIndex = from;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(code))) {
    out += esc(code.slice(last, m.index));
    if (m[1]) out += '<span class="t-an">' + esc(m[1]) + '</span>';
    else if (m[2]) out += '<span class="t-str">' + esc(m[2]) + '</span>';
    else if (m[4]) out += esc(m[3]) + '<span class="t-cmd">' + esc(m[4]) + '</span>';
    else if (m[5]) out += '<span class="t-ev">' + esc(m[5]) + '</span>';
    else out += '<span class="t-kw">' + esc(m[6]) + '</span>';
    last = m.index + m[0].length;
  }
  out += esc(code.slice(last));
  if (cm) out += '<span class="t-cm">' + esc(cm) + '</span>';
  return out;
}

/**
 * The editor mirror's HTML: each block comment in the comment color, the text between painted line by line.
 *
 * # Performance & Risk Budget
 * - Tier: P1 (runs on every key)
 * - Complexity: O(t) where t = text length
 * - Cyclomatic Complexity (CC): 2 measured with ESLint's complexity rule; target <= 12
 * - Branch Coverage: both branches in test/highlight.test.ts; target >= 70%
 * - CRAP Score: 2.0 at full coverage; threshold <= 25
 * - Caching: none
 */
export function paint(text: string, spans: [number, number][]): string {
  let out = '';
  let at = 0;
  for (const [a, b] of spans) { out += text.slice(at, a).split('\n').map(hlLine).join('\n') + '<span class="t-cm">' + esc(text.slice(a, b)) + '</span>'; at = b; }
  return out + text.slice(at).split('\n').map(hlLine).join('\n');
}
