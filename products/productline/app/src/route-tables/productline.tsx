import { Routes, Route } from "react-router-dom";
import Project from "@/pages/Project";
import ProductlineNotFound from "@/pages/ProductlineNotFound";

/**
 * productline's routes and their pages; vite.config.ts points @/route-table here in productline's build (spec 071 research R2).
 * It imports none of archline's pages, so they stay out of this build's module graph.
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
    <Route path="/" element={<Project />} />
    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE, and to PRODUCTLINE_ROUTES in src/routes.ts */}
    <Route path="*" element={<ProductlineNotFound />} />
  </Routes>
);
