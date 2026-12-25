import { defineConfig } from "@playwright/test";
import fs from "node:fs";

// The production build, served at the archline address from pages.json by a server with no fallback (spec 010 FR-010).
const { archline } = JSON.parse(fs.readFileSync(new URL("../../../pages.json", import.meta.url), "utf8"));
const PORT = 4232;
const url = `http://localhost:${PORT}${archline}`;
// capture-dyad.mjs runs the pixel checks against Dyad's build to write its references (e2e/visual.spec.ts).
const dyad = process.env.VISUAL_TARGET === "dyad" ? process.env.DYAD_URL : undefined;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  forbidOnly: true,
  reporter: [["list"], ["html", { open: "never" }]],
  snapshotPathTemplate: "{testDir}/visual/references/{arg}{ext}",
  use: {
    // The bundled Chromium, so CI and every machine run the same browser (spec 010 FR-015).
    baseURL: dyad ?? url,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: dyad ? undefined : {
    command: `node e2e/serve.mjs ${PORT}`,
    url,
  },
});
