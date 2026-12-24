import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import fs from "node:fs";
import { createRequire } from "node:module";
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
      // The app calls only eventline's parse, and its index also requires the rules and the diagram, about 55 kB compressed (#276).
      // shortcut: reaches past the package's exports to lib/parser.js; switch to a parse subpath once eventline-axi exports one.
      { find: /^eventline-axi$/, replacement: path.join(path.dirname(createRequire(import.meta.url).resolve("eventline-axi/package.json")), "lib/parser.js") },
    ],
  },
}));
