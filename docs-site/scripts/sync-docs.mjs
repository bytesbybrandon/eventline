// Builds the content Starlight reads from the Markdown that lives in the repo.
// The files in docs/ stay the source (the home page is the exception: it is drawn by src/components/Hub.astro). Nothing generated here is committed.
//   - the first "# Heading" becomes the page title and is removed from the body
//   - fenced blocks that hold eventline source are tagged eventline, so they get highlighted
//   - links between docs become site routes; links to other repo files become GitHub links
//   - the diagrams derived from examples/billing.dsl are added to the examples page
//   - a <!-- board: NAME --> line becomes the event model board of examples/NAME.dsl
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { looksLikeEventline } from '../src/code/eventline-source.mjs';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..');
const root = path.join(site, '..');
const product = path.join(root, 'products', 'eventline');
const out = path.join(site, 'src', 'content', 'docs');

const BASE = `${require('../../pages.json').root}docs`;
const REPO = 'https://github.com/bytesbybrandon/productline';

/* repo path -> page slug. The order here is not the sidebar order; astro.config.mjs owns that. */
export const PAGES = {
  'products/eventline/docs/README.md': 'index',
  'products/eventline/docs/LANGUAGE.md': 'language',
  'products/eventline/docs/EVENT-MODELING.md': 'event-modeling',
  'products/eventline/docs/EXAMPLES.md': 'examples',
  'products/eventline/docs/THINKING-GUIDE.md': 'thinking-guide',
  'products/eventline/docs/GLOSSARY.md': 'glossary',
  'products/eventline/docs/ACTORS.md': 'actors',
  'products/eventline/docs/SYSTEM-CONTEXT.md': 'system-context',
  'products/eventline/docs/TWITTER-TRANSLATION.md': 'twitter-translation',
  'products/eventline/docs/CONSISTENCY.md': 'consistency',
  'products/eventline/docs/INTERVIEW_SIMULATION.md': 'interview-simulation',
  'products/eventline/docs/ARCHITECTURE.md': 'architecture',
  'products/eventline/docs/RULES.md': 'rules',
  'products/eventline/EVENTLINE-AXI.md': 'eventline-axi',
  'CONTRIBUTING.md': 'contributing',
};

const route = (slug) => (slug === 'index' ? `${BASE}/` : `${BASE}/${slug}/`);

/* A link inside file `from` (repo-relative). Returns the link to write, or null to leave it alone. */
/**
 * Rewrites one Markdown link for the docs site.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(z) where z = path length, plus one file system stat for a link outside the site (derived by reading the code)
 * - Cyclomatic Complexity (CC): 8 measured; target <= 15
 * - Branch Coverage: 91% measured; target >= 70%
 * - CRAP Score: 8.0 measured; threshold <= 25
 * - Caching: none
 */
export function rewriteLink(target, from) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/|#|mailto:)/i.test(target)) return null;
  const [file, hash = ''] = target.split('#');
  if (!file) return null;
  const repoPath = path.posix.normalize(path.posix.join(path.posix.dirname(from), file)).replace(/\/$/, '');
  const suffix = hash ? `#${hash}` : '';
  if (PAGES[repoPath]) return route(PAGES[repoPath]) + suffix;
  const full = path.join(root, repoPath);
  const kind = fs.existsSync(full) && fs.statSync(full).isDirectory() ? 'tree' : 'blob';
  return `${REPO}/${kind}/main/${repoPath}`;
}

/* Fenced blocks with no language, or "text", that hold eventline source get the eventline language. Others stay as written. */
/**
 * Tags fenced blocks that hold eventline source.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(n·S) where n = characters, S = shape patterns (8) (derived by reading the code)
 * - Cyclomatic Complexity (CC): 1 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 1.0 measured; threshold <= 25
 * - Largest nested function: CC 4 measured (branch cov 100%, CRAP 4.0), `return body.replace(/^(```)([\w-]*)\n([\s\S]*?)^```$/gm, (m,`
 * - Caching: none
 */
export function tagEventline(body) {
  // match every block, whatever its language, so a block's closing fence is never taken for the next one's opening
  return body.replace(/^(```)([\w-]*)\n([\s\S]*?)^```$/gm, (m, fence, lang, code) => ((!lang || lang === 'text') && looksLikeEventline(code) ? `${fence}eventline\n${code}${fence}` : m));
}

/* The short name each page has in the sidebar. */
export const LABELS = {
  index: 'Overview',
  language: 'Language reference',
  'event-modeling': 'Event Modeling and DCB',
  examples: 'Worked examples',
  'thinking-guide': 'Thinking guide',
  glossary: 'Glossary',
  actors: 'Actors',
  'system-context': 'System context',
  'twitter-translation': 'Twitter translation',
  consistency: 'Consistency',
  'eventline-axi': 'The CLI',
  rules: 'Validation rules',
  'interview-simulation': 'Interview simulation',
  architecture: 'Architecture',
  contributing: 'Contributing',
};

/* The search snippet for each page: 70 to 160 characters, unique, in plain words. A test enforces it. */
export const DESCRIPTIONS = {
  index: 'Guides to eventline, a text notation for Event Modeling and DCB: learn the language, model a system and use the CLI.',
  language: 'The eventline language reference: commands, events, views, policies and Dynamic Consistency Boundaries, with the full grammar.',
  'event-modeling': 'How event storming, Event Modeling and Dynamic Consistency Boundaries (DCB) fit together, and where eventline writes the design as text.',
  examples: 'Worked eventline models for system design, a rate limiter and a payment webhook, with the commands, events and boundaries explained.',
  'thinking-guide': 'A guide to thinking in events for system design: how to find the commands, events, boundaries and views before drawing boxes.',
  glossary: 'Definitions for every eventline term: facts, events, views, commands, boundaries (DCB), policies, guards and freshness.',
  actors: 'Declare the people, services and systems that act in an eventline model, together with how each one authenticates.',
  'system-context': 'Describe a system\u2019s context in eventline: its external dependencies, data classification and constraints, and how diagrams show them.',
  'twitter-translation': 'Design Twitter with an event model: how an eventline description of tweets, likes and timelines translates into an architecture.',
  consistency: 'How an eventline decision stays consistent: what it reads, how tags and append conditions guard the write, and what the caller sees.',
  rules: 'Every eventline validation rule: what it checks, why it matters and how to fix it, in the core, Event Modeling and stricter profiles.',
  'eventline-axi': 'The eventline-axi command line tool: parse, validate and trace a model, and draw Event Modeling boards and system diagrams.',
  'interview-simulation': 'A system design interview walkthrough for a rate limiter, using an event model with Dynamic Consistency Boundaries.',
  architecture: 'How eventline is built: the parser, the model, the diagram builders and the public library API for parsing, checking and drawing.',
  contributing: 'How to contribute to eventline: the workflow, the standards for examples and docs, and where everything lives in the repo.',
};

/**
 * A page title from its first heading.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(z) where z = first line length (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 2.0 measured; threshold <= 25
 * - Caching: none
 */
export const titleOf = (source, from) => {
  const h1 = /^# +(.+)\r?\n/.exec(source);
  if (!h1) throw new Error(`${from} must start with a "# Title" line`);
  return h1[1].trim();
};

/* titles maps a repo path to its page title, so a link written as [GLOSSARY.md](./GLOSSARY.md) reads as the page's name. */
/**
 * One repository Markdown file as a docs-site page.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(n + k) where n = characters, k = links (derived by reading the code)
 * - Cyclomatic Complexity (CC): 4 measured; target <= 15
 * - Branch Coverage: 67% measured; target >= 70%
 * - CRAP Score: 4.6 measured; threshold <= 25
 * - Caching: none
 */
export function convert(source, from, titles = {}) {
  const text = source.replace(/\r\n?/g, '\n');
  const title = titleOf(text, from);
  let body = text.slice(text.indexOf('\n') + 1).replace(/^\n+/, '');
  body = body.replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, (m, label, target) => {
    const next = rewriteLink(target, from);
    if (!next) return m;
    const repoPath = path.posix.normalize(path.posix.join(path.posix.dirname(from), target.split('#')[0]));
    const text = /\.md$/.test(label) && titles[repoPath] ? titles[repoPath] : label;
    return `[${text}](${next})`;
  });
  body = tagEventline(body);
  const slug = PAGES[from];
  const description = DESCRIPTIONS[slug];
  if (!description) throw new Error(`${from} has no entry in DESCRIPTIONS`);
  const url = `https://bytesbybrandon.github.io${route(slug)}`;
  const ld = { '@context': 'https://schema.org', '@type': 'TechArticle', headline: title, description, url, inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'eventline', url: 'https://bytesbybrandon.github.io/productline/eventline/docs/' }, author: { '@type': 'Person', name: 'Brandon D. Phillips' } };
  const lines = ['---', `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`, `editUrl: ${REPO}/edit/main/${from}`];
  if (LABELS[slug]) lines.push('sidebar:', `  label: ${JSON.stringify(LABELS[slug])}`);
  lines.push('head:', '  - tag: script', '    attrs:', '      type: application/ld+json', `    content: ${JSON.stringify(JSON.stringify(ld))}`, '---', '');
  return `${lines.join('\n')}\n${body}`;
}

function diagrams() {
  const { parse, render } = require(path.join(product, 'lib', 'index.js'));
  const model = parse(fs.readFileSync(path.join(product, 'examples', 'billing.dsl'), 'utf8'));
  const dir = path.join(site, 'public', 'diagrams');
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  for (const kind of ['eventmodel', 'contextmap']) {
    for (const theme of ['light', 'dark']) {
      const name = `billing-${kind}-${theme}.svg`;
      fs.writeFileSync(path.join(dir, name), render(model, kind, 'svg', theme));
      written.push(name);
    }
  }
  return written;
}

const pair = (kind, alt) =>
  `<img class="only-light" src="${BASE}/diagrams/billing-${kind}-light.svg" alt="${alt}" />\n<img class="only-dark" src="${BASE}/diagrams/billing-${kind}-dark.svg" alt="${alt}" />`;

const MARKER = /^<!-- board: ([\w-]+) -->$/gm;
const boardPair = (name) => {
  const alt = `The event model board for examples/${name}.dsl`;
  return `<img class="only-light" src="${BASE}/diagrams/${name}-eventmodel-light.svg" alt="${alt}" />\n<img class="only-dark" src="${BASE}/diagrams/${name}-eventmodel-dark.svg" alt="${alt}" />`;
};

/**
 * Replaces each board marker in a page with the light and dark board of its example, and lists the examples to draw.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(n + m) where n = characters, m = markers, each one file system stat (derived by reading the code)
 * - Cyclomatic Complexity (CC): 2 counted by reading the code (the measure script does not parse ES modules); target <= 15
 * - Branch Coverage: 100% by test/docs-site.test.js (a marker, no marker, an unknown example); target >= 70%
 * - CRAP Score: 2.0; threshold <= 25
 * - Caching: none
 */
export function placeBoards(page, from) {
  const names = [];
  const out = page.replace(MARKER, (m, name) => {
    if (!fs.existsSync(path.join(product, 'examples', `${name}.dsl`))) throw new Error(`${from} marks a board for examples/${name}.dsl, which does not exist`);
    names.push(name);
    return boardPair(name);
  });
  return { page: out, names };
}

/**
 * Writes the light and dark event model board of each named example.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(E · render) where E = marked examples (derived by reading the code)
 * - Cyclomatic Complexity (CC): 3 counted by reading the code (the measure script does not parse ES modules); target <= 15
 * - Branch Coverage: 100% by the sync test in test/docs-site.test.js; target >= 70%
 * - CRAP Score: 3.0; threshold <= 25
 * - Caching: none
 */
function boards(names) {
  const { parse, render } = require(path.join(product, 'lib', 'index.js'));
  const dir = path.join(site, 'public', 'diagrams');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of names) {
    const model = parse(fs.readFileSync(path.join(product, 'examples', `${name}.dsl`), 'utf8'));
    for (const theme of ['light', 'dark']) fs.writeFileSync(path.join(dir, `${name}-eventmodel-${theme}.svg`), render(model, 'eventmodel', 'svg', theme));
  }
  return names.length * 2;
}

const HERO_MODEL = `user -> postTweet(content, media?) in UserTimeline(userId)
on [user-authenticated(userId)]
  --[content.length > 280]--> [tweet-rejected]
  --[default]--> [
    tweet-created { userId, content, media, createdAt: clock.wall() }
  ]
`;

const DERIVED = `

## Derived diagrams

These two are generated from \`examples/billing.dsl\` when this site is built.
Nothing in them is drawn by hand.

### The event model board

${pair('eventmodel', 'The event model board for the billing example')}

### The context map

${pair('contextmap', 'The context map for the billing example')}
`;

/**
 * Writes every docs-site page, the fonts and the derived diagrams.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (< 2 s)
 * - Complexity: O(D·n + render) where D = pages, n = characters per page (derived by reading the code)
 * - Cyclomatic Complexity (CC): 5 measured; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
export function sync() {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const marked = [];
  const titles = Object.fromEntries(Object.keys(PAGES).map((p) => [p, titleOf(fs.readFileSync(path.join(root, p), 'utf8'), p)]));
  for (const [from, slug] of Object.entries(PAGES)) {
    const placed = placeBoards(convert(fs.readFileSync(path.join(root, from), 'utf8'), from, titles), from);
    let page = placed.page;
    marked.push(...placed.names);
    if (slug === 'examples') page += DERIVED;
    if (slug === 'index') {
      // The web home is a designed hub (src/components/Hub.astro) that links to every page the README table does.
      const end = page.indexOf('\n---\n', 4) + 5;
      page = `---\ntemplate: splash\n${page.slice(4, end)}\nimport Hub from '../../components/Hub.astro';\n\n<Hub>\n\n\`\`\`eventline\n${HERO_MODEL}\`\`\`\n\n</Hub>\n`;
      fs.writeFileSync(path.join(out, 'index.mdx'), page);
      continue;
    }
    fs.writeFileSync(path.join(out, `${slug}.md`), page);
  }
  fs.writeFileSync(path.join(out, '404.md'), `---\ntitle: Page not found\n---\n\nThat page is not here.\nTry the [documentation index](${route('index')}) or the search box.\n`);
  fs.mkdirSync(path.join(site, 'public', 'fonts'), { recursive: true });
  for (const f of fs.readdirSync(path.join(product, 'site', 'assets', 'fonts'))) {
    fs.copyFileSync(path.join(product, 'site', 'assets', 'fonts', f), path.join(site, 'public', 'fonts', f));
  }
  const count = diagrams().length + boards(marked);
  console.log(`docs-site: ${Object.keys(PAGES).length} pages and ${count} diagrams synced`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) sync();
