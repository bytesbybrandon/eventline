// Spec 010 SC-007, spec 071 FR-005 and spec 075 FR-017: the compressed JavaScript each route loads, read from the production builds (#276).
// It runs after the three builds and fails when a route is over its ceiling: the shared frontend guide's for a public page,
// its own for archline's /app, and the same for productline's / and frontline's /app, which are workspaces too.
import fs from "node:fs";
import { gzipSync } from "node:zlib";

// 200 kB for a public page; /app, the workspace, has its own 285 kB, about 10% over what it loads today (260 kB).
const CEILING = 200_000;
const APP_CEILING = 285_000;
// What productline's page loads after itself for the drawing: the drawing pane and eventline's engine (spec 078 FR-004).
const DRAWING_CEILING = 80_000;
// Completion with its sentences, which the editor asks for at its first focus and the drawing for its search (spec 079 FR-014).
const COMPLETION = "src/lib/completion.ts";
const COMPLETION_CEILING = 14_000;
const BUILDS = [
  {
    name: "archline",
    dist: "../dist/",
    routes: [
      { route: "/", pages: [], ceiling: CEILING },
      { route: "/docs/<slug>", pages: ["src/pages/Docs.tsx"], ceiling: CEILING },
      { route: "/app", pages: ["src/pages/Index.tsx"], ceiling: APP_CEILING },
    ],
  },
  { name: "productline", dist: "../dist-productline/", routes: [{ route: "/", pages: [], ceiling: APP_CEILING }], later: { name: "the drawing", ceiling: DRAWING_CEILING } },
  // frontline's / and /docs are public pages that carry the engine; /app is a workspace (spec 075 FR-017, spec 076 FR-019, spec 077 FR-010).
  {
    name: "frontline",
    dist: "../dist-frontline/",
    routes: [
      { route: "/", pages: [], ceiling: CEILING },
      { route: "/docs", pages: ["src/pages/FrontlineDocs.tsx"], ceiling: CEILING },
      { route: "/app", pages: ["src/pages/Frontline.tsx"], ceiling: APP_CEILING },
    ],
  },
];

/**
 * The chunks a route loads: the given chunks and everything they import statically.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build check, run once per build)
 * - Complexity: O(C + I) where C, I = chunks and static imports in the manifest
 * - Cyclomatic Complexity (CC): 5 counted by hand (the default parameter counts); target <= 15
 * - Branch Coverage: 85.7% measured (6 of 7, the missing-chunk throw never runs on a good build); target >= 70%
 * - CRAP Score: 5.1 measured; threshold <= 25
 * - Caching: none
 */
function chunksOf(manifest, keys, seen = new Set()) {
  for (const key of keys) {
    if (seen.has(key)) continue;
    if (!manifest[key]) throw new Error(`${key} is not in the build; update BUILDS in scripts/check-route-weights.mjs`);
    seen.add(key);
    chunksOf(manifest, manifest[key].imports ?? [], seen);
  }
  return seen;
}

let over = false;
function report(what, bytes, ceiling) {
  const fits = bytes <= ceiling;
  over ||= !fits;
  console.log(`${what}: ${(bytes / 1000).toFixed(2)} kB of compressed JavaScript (ceiling ${ceiling / 1000} kB)${fits ? "" : " OVER"}`);
}
for (const { name, dist: folder, routes, later } of BUILDS) {
  const dist = new URL(folder, import.meta.url);
  const manifest = JSON.parse(fs.readFileSync(new URL(".vite/manifest.json", dist), "utf8"));
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
  // Each file is compressed alone, as it is served; Vite's own report differs by about 1%.
  const gzipped = (key) => gzipSync(fs.readFileSync(new URL(manifest[key].file, dist)), { level: 9 }).length;
  const weigh = (keys) => keys.reduce((sum, key) => sum + gzipped(key), 0);
  for (const { route, pages, ceiling } of routes) report(`${name} ${route}`, weigh([...chunksOf(manifest, [entry, ...pages])]), ceiling);
  if (later) {
    // Every chunk the page can still ask for, so a new one counts too.
    const first = chunksOf(manifest, [entry]);
    const asked = [...first].flatMap((key) => manifest[key].dynamicImports ?? []);
    if (!asked.length) throw new Error(`${name} loads nothing later; ${later.name} is in the page's own script`);
    const completion = [...chunksOf(manifest, [COMPLETION])].filter((key) => !first.has(key));
    report(`${name}, completion`, weigh(completion), COMPLETION_CEILING);
    report(`${name}, ${later.name}`, weigh([...chunksOf(manifest, asked)].filter((key) => !first.has(key) && !completion.includes(key))), later.ceiling);
  }
}
if (over) {
  console.error("A route loads more compressed JavaScript than its ceiling (spec 010 SC-007, spec 071 FR-005).");
  process.exit(1);
}
