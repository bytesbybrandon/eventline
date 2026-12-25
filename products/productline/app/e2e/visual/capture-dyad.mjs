// Captures Dyad's references for the pixel checks (spec 010 FR-018): node e2e/visual/capture-dyad.mjs <Dyad checkout>
// Builds Dyad from the commit the spec freezes (not the working tree), with pnpm at the version Dyad's CI uses, in the pinned
// Playwright image, serves it with vite preview as Dyad's CI does, and runs the "dyad:" tests of visual.spec.ts against it,
// which answer Google Fonts with the app's own files. The checkout is only read.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { COPY_REPO, REPO, inImage } from "./image.mjs";

const COMMIT = "e073b39";
const PNPM = "11.24.0";
const dyad = process.argv[2];
if (!dyad) throw new Error("usage: node e2e/visual/capture-dyad.mjs <path of the Dyad checkout>");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "archline-dyad-"));
execFileSync("git", ["-C", dyad, "archive", "-o", path.join(tmp, "dyad.tar"), COMMIT]);
const out = path.join(REPO, "products/productline/app/e2e/visual/references/dyad");
fs.mkdirSync(out, { recursive: true });

inImage(
  `mkdir /dyad && tar -xf /in/dyad.tar -C /dyad
npm install -g pnpm@${PNPM}
cd /dyad && pnpm install --frozen-lockfile && pnpm build
(pnpm preview --port 4173 --strictPort > /tmp/preview.log 2>&1 &)
${COPY_REPO}
until node -e "fetch('http://localhost:4173/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; do sleep 1; done
cd /work/products/productline/app
VISUAL_TARGET=dyad DYAD_URL=http://localhost:4173/ npx playwright test e2e/visual.spec.ts --grep "^.+ dyad: " --update-snapshots=all
rm -f /out/*.png && cp e2e/visual/references/dyad/*.png /out/`,
  [[tmp, "/in", "ro"], [out, "/out", "rw"]],
);
fs.rmSync(tmp, { recursive: true, force: true });
