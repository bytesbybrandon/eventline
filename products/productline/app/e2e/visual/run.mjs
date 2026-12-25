// Runs the pixel checks in the pinned Playwright image against archline's build: node e2e/visual/run.mjs [playwright args]
// archline's references and the test results are copied back, so --update-snapshots and the diffs reach the checkout.
import fs from "node:fs";
import path from "node:path";
import { COPY_REPO, REPO, inImage } from "./image.mjs";

const app = path.join(REPO, "products/productline/app");
const refs = path.join(app, "e2e/visual/references/archline");
const results = path.join(app, "test-results");
for (const dir of [refs, results]) fs.mkdirSync(dir, { recursive: true });
const args = process.argv.slice(2).map((a) => `'${a.replace(/'/g, "'\\''")}'`).join(" ");

inImage(
  `${COPY_REPO}
cd /work/products/productline/app && npm run build
status=0; npx playwright test e2e/visual.spec.ts ${args} || status=$?
cp e2e/visual/references/archline/*.png /refs/ 2>/dev/null || true
rm -rf /results/* && cp -r test-results/. /results/ 2>/dev/null || true
exit $status`,
  [[refs, "/refs", "rw"], [results, "/results", "rw"]],
);
