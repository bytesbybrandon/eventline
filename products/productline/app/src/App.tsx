import { Suspense } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { BrowserRouter, useLocation } from "react-router-dom";
// archline's or productline's routes, picked by the build's mode in vite.config.ts (spec 071 research R2).
import { RouteTable } from "@/route-table";

/**
 * The build's routes inside the error boundary.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
const Pages = () => (
  <ErrorBoundary resetKey={useLocation().pathname}>
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <RouteTable />
    </Suspense>
  </ErrorBoundary>
);

/**
 * The router below the build's address.
 *
 * # Performance & Risk Budget
 * - Tier: P2 (app view, as site/)
 * - Complexity: O(1) per render
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 15
 * - Branch Coverage: 100% (no branches); not measured by node --test, which does not run the app's TSX; target >= 70%
 * - CRAP Score: 1.0; threshold <= 25
 * - Caching: none
 */
const App = () => (
  // The app is served below the Pages site; the base comes from pages.json through Vite.
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <Pages />
  </BrowserRouter>
);

export default App;
