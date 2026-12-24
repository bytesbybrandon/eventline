import { lazy, Suspense } from "react";
import { AppToaster } from "@/components/AppToaster";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import NotFound from "./pages/NotFound";

// The workspace loads when it is opened, so the other pages stay light.
const Index = lazy(() => import("./pages/Index"));

const Pages = () => (
  <ErrorBoundary resetKey={useLocation().pathname}>
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <Routes>
        <Route path="/app" element={<Index />} />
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
