// Serves the production build at the archline address from pages.json, as GitHub Pages and scripts/a11y.js do:
// a folder answers with its index.html, and anything else that is not a file is a 404 (no fallback, spec 010 FR-010).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { archline } = JSON.parse(fs.readFileSync(new URL("../../../../pages.json", import.meta.url), "utf8"));
const dist = fileURLToPath(new URL("../dist", import.meta.url));
const port = Number(process.argv[2] ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

function fileFor(urlPath) {
  if (!urlPath.startsWith(archline)) return null;
  const file = path.join(dist, decodeURIComponent(urlPath.slice(archline.length)));
  if (path.relative(dist, file).startsWith("..")) return null;
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (stat?.isFile()) return file;
  const index = path.join(file, "index.html");
  return stat?.isDirectory() && fs.existsSync(index) ? index : null;
}

http
  .createServer((req, res) => {
    const file = fileFor(new URL(req.url ?? "/", "http://localhost").pathname);
    if (!file) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, () => console.log(`serving ${dist} at http://localhost:${port}${archline}`));
