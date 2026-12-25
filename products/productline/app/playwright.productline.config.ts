import { defineConfig } from "@playwright/test";
import fs from "node:fs";

// productline's production build, served at its address from pages.json by the same server as archline's suite,
// which also serves archline's build on the same origin (spec 071 research R9).
const { productline } = JSON.parse(fs.readFileSync(new URL("../../../pages.json", import.meta.url), "utf8"));
const PORT = 4233;
const url = `http://localhost:${PORT}${productline}`;
// The dev server, for spec 074 FR-003: the kept files must work there as in the build.
const DEV_PORT = 4234;
const devUrl = `http://localhost:${DEV_PORT}${productline}`;

export default defineConfig({
  testDir: "./e2e-productline",
  outputDir: "test-results-productline",
  workers: 1,
  forbidOnly: true,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-productline" }]],
  use: {
    // The bundled Chromium, so CI and every machine run the same browser (spec 010 FR-015).
    baseURL: url,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "build", testIgnore: /dev-server\.spec\.ts/ },
    { name: "dev", testMatch: /dev-server\.spec\.ts/, use: { baseURL: devUrl } },
  ],
  webServer: [
    { command: `node e2e/serve.mjs ${PORT}`, url },
    { command: `npx vite --mode productline --port ${DEV_PORT} --strictPort`, url: devUrl, timeout: 120_000 },
  ],
});
