import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import fs from "node:fs";
import path from "node:path";
import { ROUTES } from "./src/routes.ts";

// The archline address below the Pages site, written only in pages.json (spec 010 FR-009).
const { archline: base } = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../pages.json"), "utf8"));

// GitHub Pages has no fallback to index.html, so the build writes a copy for every known route (spec 010 FR-010).
function routeCopies(): Plugin {
  let outDir = "";
  return {
    name: "archline-route-copies",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      const index = path.join(outDir, "index.html");
      for (const route of ROUTES) {
        const dir = path.join(outDir, route);
        fs.mkdirSync(dir, { recursive: true });
        fs.copyFileSync(index, path.join(dir, "index.html"));
      }
    },
  };
}

/**
 * The Vite config: the Pages base, the dev server, the manifest, the route copies and the @ alias.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build config, run once per build or dev start)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: no branches, so 100%; build config is not in the node --test lcov, every app build runs it; target >= 70%
 * - CRAP Score: 1.0 computed; threshold <= 25
 * - Caching: none
 */
export default defineConfig(() => ({
  base,
  server: {
    host: "::",
    port: 8080,
  },
  // The manifest lets scripts/check-route-weights.mjs follow each route's chunks (spec 010 SC-007).
  build: { manifest: true },
  plugins: [react(), routeCopies()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(import.meta.dirname, "./src") },
    ],
  },
}));
