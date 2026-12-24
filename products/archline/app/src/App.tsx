import { AppToaster } from "@/components/AppToaster";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import NotFound from "./pages/NotFound";

const Pages = () => (
  <ErrorBoundary resetKey={useLocation().pathname}>
    <Routes>
      {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
      <Route path="*" element={<NotFound />} />
    </Routes>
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
