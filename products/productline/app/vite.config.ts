import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROUTES, PRODUCTLINE_ROUTES, FRONTLINE_ROUTES } from "./src/routes.ts";

// The addresses below the Pages site, written only in pages.json (spec 010 FR-009, spec 071).
const pages = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../pages.json"), "utf8"));

const src = (p: string) => path.resolve(import.meta.dirname, "src", p);
// productline's store, as Vite resolves it through the workspace link: its real path, never the package name.
const store = fs.realpathSync(path.resolve(import.meta.dirname, "../src"));
// archline's engine and frontline's, the same way (spec 075 FR-007).
const archlineEngine = fs.realpathSync(path.resolve(import.meta.dirname, "../../archline"));
const frontlineEngine = fs.realpathSync(path.resolve(import.meta.dirname, "../../frontline"));
// What only frontline's build may hold (spec 075 FR-007).
const FRONTLINE_ONLY = [
  src("route-tables/frontline.tsx"),
  src("frontline-main.tsx"),
  src("pages/Frontline.tsx"),
  src("pages/FrontlineNotFound.tsx"),
  src("components/frontline"),
  src("lib/frontline.ts"),
  src("lib/frontline-view.ts"),
  src("styles/frontline.css"),
  src("pages/FrontlineLanding.tsx"),
  src("hooks/use-answers.ts"),
  src("icons/frontline.svg"),
  src("hooks/use-kept-model.ts"),
  src("hooks/use-message.ts"),
  src("hooks/use-peeling.ts"),
  src("lib/frontline-film.ts"),
  src("lib/frontline-gaps.ts"),
  src("lib/frontline-fix.ts"),
  src("lib/frontline-lines.ts"),
  src("hooks/use-light.ts"),
  src("hooks/use-fixes.ts"),
  src("hooks/use-model-pane.ts"),
  src("hooks/use-back.ts"),
  src("lib/frontline-models.ts"),
  src("lib/frontline-store.ts"),
  src("hooks/use-models.ts"),
  src("styles/frontline-landing.css"),
  src("pages/FrontlineDocs.tsx"),
  src("lib/frontline-docs.ts"),
  src("styles/frontline-docs.css"),
  frontlineEngine,
];

// eventline's kept app logic and the block comment scanner it uses, unchanged, through one adapter (spec 074 FR-001, research R1).
const eventline = (p: string) => fs.realpathSync(path.resolve(import.meta.dirname, "../../eventline", p));
const KEPT = {
  "eventline-app/complete": eventline("site/app/complete.js"),
  "eventline-app/editing": eventline("site/app/editing.js"),
  "eventline-app/comments": eventline("lib/comments.js"),
  "eventline-app/store": eventline("site/app/store.js"),
  "eventline-app/session": eventline("site/app/session.js"),
};

// What each build must not contain (spec 071 FR-004, research R3): a module id equal to, or below, one of these paths.
export const FORBIDDEN: Record<string, string[]> = {
  productline: [
    src("components/archline/Logo.tsx"),
    src("route-tables/archline.tsx"),
    src("pages/Landing.tsx"),
    src("pages/Docs.tsx"),
    src("components/site"),
    src("components/docs"),
    src("lib/persistence.ts"),
    src("lib/rejected-document.ts"),
    src("lib/share-link.ts"),
    src("hooks/use-archline-document.ts"),
    src("hooks/use-share-links.ts"),
    ...FRONTLINE_ONLY,
  ],
  archline: [
    src("route-tables/productline.tsx"),
    src("pages/Project.tsx"),
    src("hooks/use-project.ts"),
    src("hooks/use-model-view.ts"),
    src("hooks/use-mode.ts"),
    src("lib/project.ts"),
    src("lib/project-store.ts"),
    src("lib/eventline-app.ts"),
    src("lib/model"),
    src("components/model"),
    src("components/productline"),
    eventline("site/app"),
    store,
    ...FRONTLINE_ONLY,
  ],
  frontline: [
    src("route-tables/archline.tsx"),
    src("route-tables/productline.tsx"),
    src("pages/Landing.tsx"),
    src("pages/Docs.tsx"),
    src("pages/Index.tsx"),
    src("pages/Project.tsx"),
    src("main.tsx"),
    src("lib/engine.ts"),
    src("lib/archline.ts"),
    src("lib/project.ts"),
    src("lib/project-store.ts"),
    // productline's own parts, the drawing of spec 078 among them. spec 074's editor and eventline's kept app logic are shared with frontline (spec 081 FR-012).
    src("hooks/use-project.ts"),
    src("hooks/use-model-view.ts"),
    src("hooks/use-mode.ts"),
    src("components/model/ModelPage.tsx"),
    src("components/model/ModelBoard.tsx"),
    src("components/model/BoardCanvas.tsx"),
    src("components/productline"),
    archlineEngine,
    store,
  ],
};

const inside = (id: string, p: string) => id === p || id.startsWith(p + path.sep);

/**
 * Fails the build when its module graph holds a module the other build owns (spec 071 FR-004).
 * With PRINT_MODULE_GRAPH=1 it also prints every module id in the graph, for the pull request.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build check, run once per build)
 * - Complexity: O(M * F) where M, F = modules in the graph and forbidden paths
 * - Cyclomatic Complexity (CC): 3 counted by hand; target <= 15
 * - Branch Coverage: not in the node --test lcov; every app build runs it, and the lane's leak experiment made it fail; target >= 70%
 * - CRAP Score: 3.0 computed; threshold <= 25
 * - Caching: none
 */
function moduleGraphCheck(mode: string): Plugin {
  return {
    name: "productline-module-graph-check",
    apply: "build",
    generateBundle() {
      const ids = [...this.getModuleIds()].map((id) => id.split("?")[0]);
      if (process.env.PRINT_MODULE_GRAPH) process.stderr.write(`module graph of the ${mode} build:\n${ids.sort().join("\n")}\n`);
      const leaks = ids.filter((id) => FORBIDDEN[mode].some((p) => inside(id, p)));
      if (leaks.length) this.error(`the ${mode} build holds modules it must not (spec 071 FR-004):\n${leaks.join("\n")}`);
    },
  };
}

// The saved mode goes on the page before anything is drawn (spec 078 FR-066): dark unless light was chosen. The key is prefKey("mode").
const MODE_FIRST = `<meta name="color-scheme" content="dark" />
    <script>
      try {
        if (localStorage.getItem("productline.v1.ui.mode") === "light") {
          document.documentElement.dataset.mode = "light";
          document.querySelector("meta[name=color-scheme]").content = "light";
        }
      } catch { /* Storage is blocked: the page opens dark. */ }
    </script>`;

// index.html is archline's; the other builds swap what is not theirs, before any script runs (spec 076 FR-018, FR-024).
// frontline's build also starts from its own entry, so archline's engine in main.tsx stays out of it (spec 075 FR-004).
const SWAPS: Record<string, [string | RegExp, string][]> = {
  productline: [
    ["<title>archline</title>", "<title>productline</title>"],
    ["/favicon.svg", "/src/icons/productline.svg"],
    ['<meta name="color-scheme" content="light" />', MODE_FIRST],
  ],
  frontline: [
    ["<title>archline</title>", "<title>frontline</title>"],
    ["/favicon.svg", "/src/icons/frontline.svg"],
    ["/src/main.tsx", "/src/frontline-main.tsx"],
    [/(<meta name="description" content=")[^"]*/, "$1frontline turns an eventline model into screens and covers in red whatever they leave out."],
  ],
};
// "pre", so the swap happens before Vite reads the entry from the page.
function pageSwaps(build: string): Plugin {
  return {
    name: "page-swaps",
    transformIndexHtml: { order: "pre", handler: (html) => (SWAPS[build] ?? []).reduce((page, [from, to]) => page.replace(from, to), html) },
    // public/ is shared, so archline's icon was copied into this build too.
    writeBundle: ({ dir }) => { if (SWAPS[build]) fs.rmSync(path.join(dir!, "favicon.svg")); },
  };
}

// GitHub Pages has no fallback to index.html, so the build writes a copy for every known route (spec 010 FR-010).
function routeCopies(routes: readonly string[]): Plugin {
  let outDir = "";
  return {
    name: "archline-route-copies",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    writeBundle() {
      const index = path.join(outDir, "index.html");
      for (const route of routes) {
        const dir = path.join(outDir, route);
        fs.mkdirSync(dir, { recursive: true });
        fs.copyFileSync(index, path.join(dir, "index.html"));
      }
    },
  };
}

/**
 * The Vite config. `vite build` is archline's build, `vite build --mode productline` is productline's (spec 071 research R2)
 * and `vite build --mode frontline` is frontline's (spec 075): the mode picks the base, the route copies, the output folder,
 * the route table and, for frontline, the entry.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (build config, run once per build or dev start)
 * - Complexity: O(1)
 * - Cyclomatic Complexity (CC): 4 counted by hand; target <= 15
 * - Branch Coverage: every mode runs in every app build; build config is not in the node --test lcov; target >= 70%
 * - CRAP Score: 4.0 computed; threshold <= 25
 * - Caching: none
 */
// What the CLI prints, for the docs page, so the page holds no copy of a command (spec 077 FR-002).
const cli = (arg: string) => JSON.stringify(execFileSync(process.execPath, [path.join(frontlineEngine, "bin/frontline-axi.mjs"), arg], { encoding: "utf8" }).trim());

// Each build's base, route copies and output folder.
const BUILDS = {
  archline: { base: pages.archline, routes: ROUTES, outDir: "dist" },
  productline: { base: pages.productline, routes: PRODUCTLINE_ROUTES, outDir: "dist-productline" },
  frontline: { base: pages.frontline, routes: FRONTLINE_ROUTES, outDir: "dist-frontline" },
};

export default defineConfig(({ mode }) => {
  const build = mode === "productline" || mode === "frontline" ? mode : "archline";
  const { base, routes, outDir } = BUILDS[build];
  return {
    base,
    server: {
      host: "::",
      port: 8080,
    },
    // ArchReference links to archline's .arch docs from both builds (spec 071 FR-050).
    define: { __ARCHLINE_BASE__: JSON.stringify(pages.archline), __EVENTLINE_BASE__: JSON.stringify(pages.root), ...(build === "frontline" && { __FRONTLINE_HELP__: cli("help"), __FRONTLINE_VERSION__: cli("--version") }) },
    // The manifest lets scripts/check-route-weights.mjs follow each route's chunks (spec 010 SC-007).
    build: { manifest: true, outDir },
    plugins: [pageSwaps(build), react(), routeCopies(routes), moduleGraphCheck(build)],
    // The kept files are UMD: prebundled, the dev server reads them as CommonJS, as the build does (spec 074 FR-003).
    optimizeDeps: { include: Object.keys(KEPT) },
    resolve: {
      // The route table comes before "@", which would otherwise take "@/route-table" as a file in src/.
      alias: [
        // archline's workspace imports its own mark; productline's build draws productline's there.
        ...(build === "productline" ? [{ find: /^\.\/Logo$/, replacement: src("components/productline/Logo.tsx") }] : []),
        { find: "@/route-table", replacement: src(`route-tables/${build}.tsx`) },
        { find: "@", replacement: path.resolve(import.meta.dirname, "./src") },
        ...Object.entries(KEPT).map(([find, replacement]) => ({ find, replacement })),
      ],
    },
  };
});
