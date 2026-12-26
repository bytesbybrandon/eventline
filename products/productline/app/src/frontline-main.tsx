// frontline's entry (spec 075 FR-004): main.tsx without archline's engine, which frontline's page does not use.
// vite.config.ts puts it in index.html in frontline's build only.
import "@/hooks/use-back"; // before the router
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { reportError } from "@/lib/report-error";
import "./globals.css";
import "./styles/frontline.css";

createRoot(document.getElementById("root")!, {
  onCaughtError: (error) => reportError(error, "a page failed and its error screen is shown"),
  onUncaughtError: (error) => reportError(error, "the app failed"),
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
