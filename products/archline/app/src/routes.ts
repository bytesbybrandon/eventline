// The known routes below the archline address, as data only, so vite.config.ts can read them (spec 010 FR-010).
// The build writes a copy of index.html for each, because GitHub Pages has no fallback to it; the router renders them.
// Phase 1 routes no screen yet, so every path shows the not-found page; phases 2 and 3 add /app, /docs and /docs/<slug>.
export const ROUTES: readonly string[] = [];
