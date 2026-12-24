// Spec 010 SC-007: the compressed JavaScript each route loads, read from the production build (#276).
// It runs after `vite build` and fails when the landing page or a docs page is over the shared frontend guide's ceiling.
import fs from "node:fs";
import { gzipSync } from "node:zlib";

const dist = new URL("../dist/", import.meta.url);
const manifest = JSON.parse(fs.readFileSync(new URL(".vite/manifest.json", dist), "utf8"));

// 200 kB for a public page; spec 010 sets no ceiling for /app, so its figure is reported only.
const CEILING = 200_000;
const ROUTES = [
  { route: "/", pages: [], ceiling: CEILING },
  { route: "/docs/<slug>", pages: ["src/pages/Docs.tsx"], ceiling: CEILING },
  { route: "/app", pages: ["src/pages/Index.tsx"], ceiling: Infinity },
];
const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);

/**
 * The chunks a route loads: the given chunks and everything they import statically.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build check, run once per build)
 * - Complexity: O(C + I) where C, I = chunks and static imports in the manifest
 * - Cyclomatic Complexity (CC): 5 counted by hand; target <= 15
 * - Branch Coverage: 85.7% measured (6 of 7, the missing-chunk throw never runs on a good build); target >= 70%
 * - CRAP Score: 5.1 measured; threshold <= 25
 * - Caching: none
 */
function chunksOf(keys, seen = new Set()) {
  for (const key of keys) {
    if (seen.has(key)) continue;
    if (!manifest[key]) throw new Error(`${key} is not in the build; update ROUTES in scripts/check-route-weights.mjs`);
    seen.add(key);
    chunksOf(manifest[key].imports ?? [], seen);
  }
  return seen;
}

// Each file is compressed alone, as it is served; Vite's own report differs by about 1%.
const gzipped = (key) => gzipSync(fs.readFileSync(new URL(manifest[key].file, dist)), { level: 9 }).length;

let over = false;
for (const { route, pages, ceiling } of ROUTES) {
  const bytes = [...chunksOf([entry, ...pages])].reduce((sum, key) => sum + gzipped(key), 0);
  const fits = bytes <= ceiling;
  over ||= !fits;
  const limit = ceiling === Infinity ? "no ceiling" : `ceiling ${ceiling / 1000} kB`;
  console.log(`${route}: ${(bytes / 1000).toFixed(2)} kB of compressed JavaScript (${limit})${fits ? "" : " OVER"}`);
}
if (over) {
  console.error("A public page loads more compressed JavaScript than the 200 kB ceiling (spec 010 SC-007).");
  process.exit(1);
}
