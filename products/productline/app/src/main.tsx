import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { EngineContext } from "@/hooks/use-engine";
import { createEngine } from "@/lib/engine";
import { reportError } from "@/lib/report-error";
import "./globals.css";

const engine = createEngine();

createRoot(document.getElementById("root")!, {
  onCaughtError: (error) => reportError(error, "a page failed and its error screen is shown"),
  onUncaughtError: (error) => reportError(error, "the app failed"),
}).render(
  <ErrorBoundary>
    <EngineContext.Provider value={engine}>
      <App />
    </EngineContext.Provider>
  </ErrorBoundary>,
);
