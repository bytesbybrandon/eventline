import { lazy } from "react";
import { Routes, Route } from "react-router-dom";
import FrontlineLanding from "@/pages/FrontlineLanding";
import FrontlineNotFound from "@/pages/FrontlineNotFound";

// The app and the docs load when they are opened, so the landing page stays light (spec 076 FR-002, spec 077 FR-010).
const Frontline = lazy(() => import("@/pages/Frontline"));
const FrontlineDocs = lazy(() => import("@/pages/FrontlineDocs"));

/**
 * frontline's routes and their pages; vite.config.ts points @/route-table here in frontline's build (spec 075 FR-003).
 * It imports neither archline's nor productline's pages, so they stay out of this build's module graph.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
export const RouteTable = () => (
  <Routes>
    <Route path="/" element={<FrontlineLanding />} />
    <Route path="/app" element={<Frontline />} />
    <Route path="/docs" element={<FrontlineDocs />} />
    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE, and to FRONTLINE_ROUTES in src/routes.ts */}
    <Route path="*" element={<FrontlineNotFound />} />
  </Routes>
);
