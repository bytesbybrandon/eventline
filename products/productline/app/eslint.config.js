import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// The bare package name only: a pattern would also match @/lib/archline and @/components/archline/* (spec 010 FR-003).
const engineOnly = {
  name: "archline-axi",
  message: "Only src/lib/archline.ts and src/lib/engine.ts import the engine. Import from @/lib/archline.",
};
const storeOnly = {
  name: "productline-project",
  message: "Only src/lib/project.ts and src/lib/project-store.ts import the project store. Import from @/lib/project.",
};
const frontlineOnly = {
  name: "frontline-axi",
  message: "Only src/lib/frontline.ts imports frontline's engine. Import from @/lib/frontline.",
};
const adapters = {
  group: ["@/lib/persistence", "@/lib/engine", "@/lib/project-store"],
  message: "Views reach storage and the engine through hooks (use-archline-document, use-share-links, use-engine, use-project).",
};
// eventline's kept app logic (spec 074 FR-002): the alias, or any path into eventline's folder, only from its adapter.
const keptOnly = {
  // A path into eventline's folder, written with [/] so the old-address check of the root tests does not read it as one.
  regex: "^eventline-app/|(^|[/])eventline[/](site[/]app|lib)[/]",
  message: "Only src/lib/eventline-app.ts, completion.ts and frontline-store.ts import eventline's kept app logic. Import from @/lib/eventline-app.",
};
// frontline's saved models have an adapter of their own, so productline's build does not get them (spec 082).
const keptAdapters = ["src/lib/eventline-app.ts", "src/lib/completion.ts", "src/lib/frontline-store.ts", "src/types/eventline-app.d.ts"];
// eventline's whole engine: frontline's page holds it, productline loads it after the page (spec 078 FR-002).
const drawingOnly = {
  name: "eventline-axi",
  message: "Only src/lib/frontline.ts imports eventline-axi; the drawing loads it with loadEngine from @/lib/eventline-app.",
};
// no-restricted-imports does not see import(), so each engine is named here too (spec 078 FR-002).
const engineImport = (names) => ({
  selector: `ImportExpression > Literal[value=/^(${names})/]`,
  message: "Load an engine through its adapter in src/lib.",
});
const lazyEngine = engineImport("(archline|frontline|eventline)-axi|productline-project|eventline-app");
// The adapters of the two packages: each imports its own package and not the other (spec 071 research R10).
const engineAdapters = ["src/lib/archline.ts", "src/lib/engine.ts"];
const storeAdapters = ["src/lib/project.ts", "src/lib/project-store.ts"];
// frontline's one adapter (spec 075 FR-005); it imports neither of the other two packages.
const frontlineAdapters = ["src/lib/frontline.ts"];

// The app is served below the Pages site, so an href that starts with / skips the base path (spec 010 FR-009).
const rootHref = "Start the address from import.meta.env.BASE_URL, or use a router Link, which adds the base path.";
const hrefRules = [
  'JSXAttribute[name.name="href"] > Literal[value=/^\\//]',
  'JSXAttribute[name.name="href"] > JSXExpressionContainer > Literal[value=/^\\//]',
  'JSXAttribute[name.name="href"] > JSXExpressionContainer > TemplateLiteral > TemplateElement:first-child[value.raw=/^\\//]',
].map((selector) => ({ selector, message: rootHref }));

// A rule for class names and attributes, in plain strings and in templates.
const inText = (pattern, message) =>
  [`Literal[value=/${pattern}/]`, `TemplateElement[value.raw=/${pattern}/]`].map((selector) => ({ selector, message }));

export default tseslint.config(
  { ignores: ["dist", "dist-productline", "playwright-report", "test-results", "playwright-report-productline", "test-results-productline", "dist-frontline", "playwright-report-frontline", "test-results-frontline"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    // Flat config replaces a rule's options per block, so there is one block per group of files (spec 071 research R10).
    files: ["src/**/*.{ts,tsx}"],
    ignores: [...engineAdapters, ...storeAdapters, ...frontlineAdapters, ...keptAdapters],
    rules: { "no-restricted-imports": ["error", { paths: [engineOnly, storeOnly, frontlineOnly, drawingOnly], patterns: [keptOnly] }] },
  },
  {
    files: engineAdapters,
    rules: { "no-restricted-imports": ["error", { paths: [storeOnly, frontlineOnly, drawingOnly], patterns: [keptOnly] }] },
  },
  {
    files: storeAdapters,
    rules: { "no-restricted-imports": ["error", { paths: [engineOnly, frontlineOnly, drawingOnly], patterns: [keptOnly] }] },
  },
  {
    files: frontlineAdapters,
    rules: { "no-restricted-imports": ["error", { paths: [engineOnly, storeOnly], patterns: [keptOnly] }] },
  },
  {
    files: keptAdapters,
    rules: { "no-restricted-imports": ["error", { paths: [engineOnly, storeOnly, frontlineOnly, drawingOnly] }] },
  },
  {
    // Flat config replaces a rule's options per block, so the blocks below repeat the href rules.
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...hrefRules, lazyEngine] },
  },
  {
    files: ["src/{components,pages,docs}/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**"],
    rules: {
      "no-restricted-imports": ["error", { paths: [engineOnly, storeOnly, frontlineOnly, drawingOnly], patterns: [adapters, keptOnly] }],
      "no-restricted-syntax": [
        "error",
        { selector: "ExportAllDeclaration", message: "Name what is exported." },
        ...inText("#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b", "Use a colour from src/styles/theme.css."),
        ...inText("\\b(bg|text|border|divide|ring|outline|fill|stroke)-(white|black)\\b", "Use a colour token, such as foreground."),
        ...inText("-\\[[^\\]]*\\dpx", "Use the scale, or name the size in tailwind.config.ts."),
        ...hrefRules,
        lazyEngine,
      ],
    },
  },
  {
    files: ["src/lib/**/*.ts", "src/hooks/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", { selector: "ExportAllDeclaration", message: "Name what is exported." }, ...hrefRules, lazyEngine] },
  },
  {
    files: keptAdapters,
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "ExportAllDeclaration", message: "Name what is exported." },
        ...hrefRules,
        engineImport("(archline|frontline)-axi|productline-project"),
      ],
    },
  },
  // PERFORMANCE-STANDARDS.md: each folder's CC limit, then the files over it today, each held at its highest CC so it cannot grow.
  { files: ["src/**/*.{ts,tsx}"], rules: { complexity: ["error", 15] } },
  { files: ["src/lib/**/*.ts", "src/hooks/**/*.{ts,tsx}"], rules: { complexity: ["error", 12] } },
  { files: ["src/components/archline/TracePanel.tsx"], rules: { complexity: ["error", 16] } },
  { files: ["src/hooks/use-project.ts"], rules: { complexity: ["error", 17] } },
  { files: ["src/components/archline/DiagramCanvas.tsx", "src/hooks/use-canvas-gestures.ts"], rules: { complexity: ["error", 18] } },
  { files: ["src/lib/layout.ts"], rules: { complexity: ["error", 22] } },
  { files: ["src/components/archline/Workspace.tsx"], rules: { complexity: ["error", 27] } },
  {
    // Generated by shadcn/ui and kept as it comes, and a config that Tailwind loads as CommonJS.
    files: ["src/components/ui/**/*.{ts,tsx}", "tailwind.config.ts"],
    rules: {
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-require-imports": "off",
      "react-refresh/only-export-components": "off",
    },
  },
);
