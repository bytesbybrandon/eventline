'use strict';

/* Picks the browser suites of products/productline/app that ci.yml runs, as a JSON job matrix.
 * Usage: node scripts/app-suites.js [file], where file lists the changed paths, one per line; without it every suite runs.
 * A suite is left out only when every changed path is known not to reach its app. A path no rule names runs every suite,
 * so shared app code, the lockfile, packages/, the engines and the workflows need no rule.
 */
const fs = require('fs');

const APP = 'products/productline/app/';
// archline's suite takes over 7 minutes, so it is split. --fully-parallel splits it by test, not by file, because the pixel checks
// are over half of it in one file; the config still runs one worker.
const JOBS = [
  ...[1, 2, 3].map((n) => ({ suite: 'archline', name: `archline-${n}`, run: `npm run e2e -- --fully-parallel --shard=${n}/3` })),
  { suite: 'productline', name: 'productline', run: 'npm run e2e:productline' },
  { suite: 'frontline', name: 'frontline', run: 'npm run e2e:frontline' },
];

// What only one app's build holds: FORBIDDEN in the app's vite.config.ts keeps each path out of the other two builds,
// and test/app-suites.test.js checks this list against it. A path ending in / is a folder.
const ONLY = {
  archline: ['src/route-tables/archline.tsx', 'src/pages/Landing.tsx', 'src/pages/Docs.tsx'],
  productline: [
    'src/route-tables/productline.tsx',
    'src/pages/Project.tsx',
    'src/hooks/use-project.ts',
    'src/hooks/use-model-view.ts',
    'src/lib/project.ts',
    'src/lib/project-store.ts',
    'src/components/productline/',
  ],
  frontline: [
    'src/route-tables/frontline.tsx',
    'src/frontline-main.tsx',
    'src/pages/Frontline.tsx',
    'src/pages/FrontlineNotFound.tsx',
    'src/components/frontline/',
    'src/lib/frontline.ts',
    'src/lib/frontline-view.ts',
    'src/styles/frontline.css',
    'src/pages/FrontlineLanding.tsx',
    'src/hooks/use-answers.ts',
    'src/icons/frontline.svg',
    'src/hooks/use-kept-model.ts',
    'src/hooks/use-message.ts',
    'src/hooks/use-peeling.ts',
    'src/lib/frontline-film.ts',
    'src/lib/frontline-gaps.ts',
    'src/lib/frontline-fix.ts',
    'src/lib/frontline-lines.ts',
    'src/hooks/use-light.ts',
    'src/hooks/use-fixes.ts',
    'src/hooks/use-model-pane.ts',
    'src/hooks/use-back.ts',
    'src/lib/frontline-models.ts',
    'src/lib/frontline-store.ts',
    'src/hooks/use-models.ts',
    'src/hooks/use-look.ts',
    'src/hooks/use-menu.ts',
    'src/lib/frontline-design.ts',
    'src/styles/frontline-landing.css',
    'src/pages/FrontlineDocs.tsx',
    'src/lib/frontline-docs.ts',
    'src/styles/frontline-docs.css',
  ],
};
// The model editor, which productline and frontline share: a change starts both of their suites, and archline's build may not hold it.
const EDITOR = ['src/lib/eventline-app.ts', 'src/lib/model/', 'src/components/model/'];
// Each suite's own tests. e2e/serve.mjs is not here: every suite runs it.
const TESTS = { archline: /^e2e\/([^/]+\.spec\.ts$|visual\/)/, productline: /^e2e-productline\//, frontline: /^e2e-frontline\// };
// Prose and the docs records, which no build reads.
const DOCS = /^(?!products\/productline\/app\/(src|public)\/).*\.md$|(^|\/)\.documentation\//;

const under = (paths, file) => paths.some((p) => (p.endsWith('/') ? file.startsWith(p) : file === p));
const owns = (suite, file) => TESTS[suite].test(file) || under(ONLY[suite], file) || (suite !== 'archline' && under(EDITOR, file));

/**
 * The matrix entries to run for the changed paths; every entry when there are none to judge by.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (CI script, run once per run)
 * - Complexity: O(P * R) where P, R = changed paths and rules
 * - Cyclomatic Complexity (CC): 5 measured, its callbacks 1; target <= 15
 * - Branch Coverage: 100% measured; target >= 70%
 * - CRAP Score: 5.0 measured; threshold <= 25
 * - Caching: none
 */
function jobsFor(paths) {
  if (!paths.length) return JOBS;
  const needed = new Set();
  for (const p of paths.filter((x) => !DOCS.test(x))) {
    const owners = p.startsWith(APP) ? Object.keys(ONLY).filter((suite) => owns(suite, p.slice(APP.length))) : [];
    if (!owners.length) return JOBS;
    owners.forEach((suite) => needed.add(suite));
  }
  return JOBS.filter((job) => needed.has(job.suite));
}

if (require.main === module) {
  const file = process.argv[2];
  console.log(JSON.stringify(jobsFor(file ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : [])));
}

module.exports = { JOBS, ONLY, EDITOR, jobsFor };
