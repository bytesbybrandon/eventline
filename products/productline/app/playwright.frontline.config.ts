import { defineConfig } from "@playwright/test";
import fs from "node:fs";

// frontline's production build (spec 075 FR-018), served at its address from pages.json by the same server as archline's suite,
// which also serves archline's build on the same origin (spec 071 research R9).
const { frontline } = JSON.parse(fs.readFileSync(new URL("../../../pages.json", import.meta.url), "utf8"));
const PORT = 4234;
const url = `http://localhost:${PORT}${frontline}`;

export default defineConfig({
  testDir: "./e2e-frontline",
  outputDir: "test-results-frontline",
  workers: 1,
  forbidOnly: true,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-frontline" }]],
  use: {
    // The bundled Chromium, so CI and every machine run the same browser (spec 010 FR-015).
    baseURL: url,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node e2e/serve.mjs ${PORT}`,
    url,
  },
});
