import { lazy, Suspense } from "react";
import { AppToaster } from "@/components/AppToaster";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound";
import { DOC_PAGES } from "./docs/pages";

// The workspace and the docs load when they are opened, so the landing page stays light.
const Index = lazy(() => import("./pages/Index"));
const Docs = lazy(() => import("./pages/Docs"));

const Pages = () => (
  <ErrorBoundary resetKey={useLocation().pathname}>
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<Index />} />
        <Route path="/docs" element={<Navigate to={`/docs/${DOC_PAGES[0].slug}`} replace />} />
        <Route path="/docs/:slug" element={<Docs />} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  </ErrorBoundary>
);

const App = () => (
  <TooltipProvider>
    <Toaster />
    <AppToaster />
    {/* The app is served below the Pages site; the base comes from pages.json through Vite. */}
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Pages />
    </BrowserRouter>
  </TooltipProvider>
);

export default App;
