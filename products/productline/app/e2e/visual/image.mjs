// Runs a shell script in the pinned Playwright image (spec 010 FR-018) on a copy of the repository, so the Windows or
// macOS node_modules of the checkout are never touched. The image's version is the lockfile's @playwright/test.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = fileURLToPath(new URL("../../../../../", import.meta.url));
const lock = JSON.parse(fs.readFileSync(path.join(REPO, "package-lock.json"), "utf8"));
export const IMAGE = `mcr.microsoft.com/playwright:v${lock.packages["node_modules/@playwright/test"].version}-noble`;

/** Copies the repository to /work without its installs and builds, and installs it there. */
export const COPY_REPO = `mkdir -p /work && cd /repo && tar --exclude=node_modules --exclude=./.git --exclude=dist --exclude=dist-productline --exclude=test-results --exclude=playwright-report -cf - . | tar -xf - -C /work
cd /work && npm ci --no-audit --no-fund`;

/** mounts: [host path, container path, "ro" | "rw"]. Exits with the script's code. */
export function inImage(script, mounts) {
  const volumes = [[REPO, "/repo", "ro"], ...mounts].flatMap(([from, to, mode]) => ["-v", `${path.resolve(from)}:${to}:${mode}`]);
  const run = spawnSync("docker", ["run", "--rm", "--ipc=host", ...volumes, IMAGE, "bash", "-ec", script], { stdio: "inherit" });
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
