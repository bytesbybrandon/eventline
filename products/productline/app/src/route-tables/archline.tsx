import { lazy } from "react";
import { Routes, Route } from "react-router-dom";
import Landing from "@/pages/Landing";
import NotFound from "@/pages/NotFound";

// The workspace and the docs load when they are opened, so the landing page stays light.
const Index = lazy(() => import("@/pages/Index"));
const Docs = lazy(() => import("@/pages/Docs"));

/**
 * archline's routes and their pages; vite.config.ts points @/route-table here in archline's build (spec 071 research R2).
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
    <Route path="/" element={<Landing />} />
    <Route path="/app" element={<Index />} />
    {/* Docs sends /docs to its first page, so the docs pages stay out of the landing page's script. */}
    <Route path="/docs/:slug?" element={<Docs />} />
    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE, and to ROUTES in src/routes.ts */}
    <Route path="*" element={<NotFound />} />
  </Routes>
);
