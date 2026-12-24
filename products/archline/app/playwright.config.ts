import { defineConfig } from "@playwright/test";
import fs from "node:fs";

// The production build, served at the archline address from pages.json by a server with no fallback (spec 010 FR-010).
const { archline } = JSON.parse(fs.readFileSync(new URL("../../../pages.json", import.meta.url), "utf8"));
const PORT = 4232;
const url = `http://localhost:${PORT}${archline}`;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  forbidOnly: true,
  reporter: [["list"], ["html", { open: "never" }]],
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
