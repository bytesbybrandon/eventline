// The known routes below the archline address, as data only, so vite.config.ts can read them (spec 010 FR-010).
// The build writes a copy of index.html for each, because GitHub Pages has no fallback to it; the router renders them.
// The docs slugs repeat src/docs/pages.ts, which imports the pages themselves; e2e/smoke.spec.ts checks they match.
export const ROUTES: readonly string[] = [
  "/",
  "/app",
  "/docs",
  "/docs/getting-started",
  "/docs/reading-the-diagram",
  "/docs/loads",
  "/docs/arch-language",
  "/docs/rules",
];

// productline's known routes below its address (spec 071 research R2).
export const PRODUCTLINE_ROUTES: readonly string[] = ["/"];

// frontline's known routes below its address (spec 075 FR-003): the landing page, the app (spec 076 FR-001) and the docs (spec 077).
export const FRONTLINE_ROUTES: readonly string[] = ["/", "/app", "/docs"];
