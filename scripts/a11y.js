'use strict';

/* Checks every built page against WCAG 2.2 AA with axe and fails on serious or critical violations.
 * Usage: node scripts/a11y.js <dir>, where <dir> holds what GitHub Pages serves, as scripts/build-pages.js writes it
 * (the products page, eventline's landing page and app, the docs under eventline/docs/, and archline's app under archline/).
 * The tree is served at `site` from pages.json, like on GitHub Pages, so root-relative links resolve.
 * Each page opens with reduced motion, so colours are measured once nothing is fading in (archline spec 010 US3).
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');

const BASE = require('../pages.json').site;
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const FAIL = new Set(['serious', 'critical']);
// Known findings in third-party markup, waived node by node and still printed. Keep each reason to one line.
const WAIVED = [
  // Starlight's search button: name "Search", but its visible text sits in an aria-hidden span and a Ctrl K hint. Same in Starlight 0.43.1.
  { rule: 'label-content-name-mismatch', target: 'button[data-open-modal=""]' },
  // archline's diagram nodes: axe joins a node's separate SVG texts with no space ("Clientclient"); the app's e2e checks their names.
  { rule: 'label-content-name-mismatch', target: /^g\[aria-label="[^"]*"\]$/, page: /\/archline\/app\/$/ },
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

/**
 * The served path of every page under root, sorted; Google's site verification file is not a page.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI check, run once per pull request)
 * - Complexity: O(f log f) where f = files under root
 * - Cyclomatic Complexity (CC): 1 counted by hand, the filter callback 2 and the map callback 1; target <= 15
 * - Branch Coverage: 100% (4 of 4) from node --test --experimental-test-coverage --test-reporter=lcov; target >= 70%
 * - CRAP Score: 1.0 from those; threshold <= 25
 * - Caching: none
 */
function pagesOf(root, base) {
  return fs.readdirSync(root, { recursive: true })
    .filter((f) => f.endsWith('.html') && !/^google[0-9a-f]+\.html$/.test(path.basename(f)))
    .map((f) => base + f.split(path.sep).join('/').replace(/(^|\/)index\.html$/, '$1'))
    .sort();
}

/**
 * A request handler that serves root at base, like GitHub Pages: a folder serves its index.html, and a path outside base or root is a 404.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI check, run once per pull request)
 * - Complexity: O(1) per request, plus streaming the file
 * - Cyclomatic Complexity (CC): 1 counted by hand, its handler 10; target <= 15
 * - Branch Coverage: 100% (1 of 1, handler 12 of 12) from node --test --experimental-test-coverage --test-reporter=lcov; target >= 70%
 * - CRAP Score: 10.0 (handler) from those; threshold <= 25
 * - Caching: none
 */
function serve(root, base) {
  return (req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = url.startsWith(base) ? path.join(root, url.slice(base.length)) : '';
    if (file && !(file + path.sep).startsWith(root + path.sep)) file = ''; // with the separator, so a sibling such as pages2/ is outside pages/
    if (file && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!file || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  };
}

/**
 * Whether a WAIVED entry covers node n of violation v on page.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI check, run once per pull request)
 * - Complexity: O(w) where w = waivers
 * - Cyclomatic Complexity (CC): 1 counted by hand, its callback 5; target <= 15
 * - Branch Coverage: 100% (1 of 1, callback 6 of 6) from node --test --experimental-test-coverage --test-reporter=lcov; target >= 70%
 * - CRAP Score: 5.0 (callback) from those; threshold <= 25
 * - Caching: none
 */
function waived(page, v, n) {
  const target = n.target.join(' ');
  return WAIVED.some((w) => w.rule === v.id && (!w.page || w.page.test(page))
    && (w.target instanceof RegExp ? w.target.test(target) : w.target === target));
}

/**
 * The number of blocking violations on page and the lines to print: the page's verdict, then each violation and its first five nodes.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI check, run once per pull request)
 * - Complexity: O(V · N · w) where V = violations, N = nodes, w = waivers
 * - Cyclomatic Complexity (CC): 5 counted by hand, the filter callback 2 and the other callbacks 1; target <= 15
 * - Branch Coverage: 100% (10 of 10) from node --test --experimental-test-coverage --test-reporter=lcov; target >= 70%
 * - CRAP Score: 5.0 from those; threshold <= 25
 * - Caching: none
 */
function verdict(page, violations) {
  const blocking = violations.filter((v) => FAIL.has(v.impact) && v.nodes.some((n) => !waived(page, v, n))).length;
  const lines = [`${blocking ? 'FAIL' : 'ok  '} ${page}`];
  for (const v of violations) {
    lines.push(`  ${v.impact} ${v.id}: ${v.help} (${v.nodes.length})`);
    for (const n of v.nodes.slice(0, 5)) lines.push(`    ${waived(page, v, n) ? 'waived ' : ''}${n.target.join(' ')}`);
  }
  return { blocking, lines };
}

/**
 * The axe violations of the page at url, opened with reduced motion once its scripts are idle.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI check, run once per pull request)
 * - Complexity: O(1) plus one page load and one axe run
 * - Cyclomatic Complexity (CC): 1 counted by hand, its three callbacks 1 each; target <= 15
 * - Branch Coverage: 0% from node --test --experimental-test-coverage --test-reporter=lcov, below target (it needs Chromium, which only the accessibility job in ci.yml runs); target >= 70%
 * - CRAP Score: 2.0 from those; threshold <= 25
 * - Caching: none
 */
async function audit(browser, url) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  try {
    const tab = await context.newPage();
    await tab.goto(url, { waitUntil: 'networkidle' });
    // Scripts finish in idle time, e.g. the docs make wide code blocks focusable after a resize observer fires.
    await tab.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestIdleCallback(r, { timeout: 1000 })))));
    return (await new AxeBuilder({ page: tab }).withTags(TAGS).analyze()).violations;
  } finally {
    await context.close();
  }
}

/**
 * Serves the folder argv names at BASE, checks every page in Chromium and resolves the exit code, 2 for a folder without index.html.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI check, run once per pull request)
 * - Complexity: O(p) page checks where p = pages
 * - Cyclomatic Complexity (CC): 6 counted by hand, its listen callback 1; target <= 15
 * - Branch Coverage: 33.3% (1 of 3) from node --test --experimental-test-coverage --test-reporter=lcov, through child processes; target >= 70%, below target (past the usage exit it needs Chromium, which only the accessibility job in ci.yml runs)
 * - CRAP Score: 16.7 from those; threshold <= 25
 * - Caching: none
 */
async function main(argv) {
  const root = path.resolve(argv[0] || '');
  if (!argv[0] || !fs.existsSync(path.join(root, 'index.html'))) {
    console.error('usage: node scripts/a11y.js <dir with index.html>');
    return 2;
  }
  const pages = pagesOf(root, BASE);
  const server = http.createServer(serve(root, BASE));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  let failures = 0;
  try {
    for (const page of pages) {
      const { blocking, lines } = verdict(page, await audit(browser, origin + page));
      failures += blocking;
      console.log(lines.join('\n'));
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`${pages.length} pages, ${failures} serious or critical violations`);
  return failures ? 1 : 0;
}

if (require.main === module) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
module.exports = { pagesOf, serve, waived, verdict, main };
