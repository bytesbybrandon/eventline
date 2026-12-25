import { lazy, Suspense } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";

// The workspace and the docs load when they are opened, so the landing page stays light.
const Index = lazy(() => import("./pages/Index"));
const Docs = lazy(() => import("./pages/Docs"));

/**
 * Each known route and its page.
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
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<Index />} />
        {/* Docs sends /docs to its first page, so the docs pages stay out of the landing page's script. */}
        <Route path="/docs/:slug?" element={<Docs />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  </ErrorBoundary>
);

/**
 * The router below the archline address.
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
