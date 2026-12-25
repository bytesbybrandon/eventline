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
const adapters = {
  group: ["@/lib/persistence", "@/lib/engine", "@/lib/project-store"],
  message: "Views reach storage and the engine through hooks (use-archline-document, use-share-links, use-engine, use-project).",
};
// The adapters of the two packages: each imports its own package and not the other (spec 071 research R10).
const engineAdapters = ["src/lib/archline.ts", "src/lib/engine.ts"];
const storeAdapters = ["src/lib/project.ts", "src/lib/project-store.ts"];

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
  { ignores: ["dist", "dist-productline", "playwright-report", "test-results", "playwright-report-productline", "test-results-productline"] },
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
    ignores: [...engineAdapters, ...storeAdapters],
    rules: { "no-restricted-imports": ["error", { paths: [engineOnly, storeOnly] }] },
  },
  {
    files: engineAdapters,
    rules: { "no-restricted-imports": ["error", { paths: [storeOnly] }] },
  },
  {
    files: storeAdapters,
    rules: { "no-restricted-imports": ["error", { paths: [engineOnly] }] },
  },
  {
    // Flat config replaces a rule's options per block, so the blocks below repeat the href rules.
    files: ["src/**/*.{ts,tsx}"],
    rules: { "no-restricted-syntax": ["error", ...hrefRules] },
  },
  {
    files: ["src/{components,pages,docs}/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**"],
    rules: {
      "no-restricted-imports": ["error", { paths: [engineOnly, storeOnly], patterns: [adapters] }],
      "no-restricted-syntax": [
        "error",
        { selector: "ExportAllDeclaration", message: "Name what is exported." },
        ...inText("#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b", "Use a colour from src/styles/theme.css."),
        ...inText("\\b(bg|text|border|divide|ring|outline|fill|stroke)-(white|black)\\b", "Use a colour token, such as foreground."),
        ...inText("-\\[[^\\]]*\\dpx", "Use the scale, or name the size in tailwind.config.ts."),
        ...hrefRules,
      ],
    },
  },
  {
    files: ["src/lib/**/*.ts", "src/hooks/**/*.ts"],
    rules: { "no-restricted-syntax": ["error", { selector: "ExportAllDeclaration", message: "Name what is exported." }, ...hrefRules] },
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
