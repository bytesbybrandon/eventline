// The known routes below the archline address, as data only, so vite.config.ts can read them (spec 010 FR-010).
// The build writes a copy of index.html for each, because GitHub Pages has no fallback to it; the router renders them.
// Phase 2 routes the workspace; phase 3 adds /, /docs and /docs/<slug>.
export const ROUTES: readonly string[] = ["/app"];
