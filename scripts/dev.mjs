// The whole site on one port, at the addresses in pages.json: the products page, eventline, archline's app, productline's and frontline's, with live reload.
// Usage: npm run dev [-- --port 8080]. Each part keeps its own Vite config; this file only sends a request to the part that owns it.
// The docs site is not here: it needs its own install and build in docs-site/.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';

const repo = path.join(import.meta.dirname, '..');
const { site, root, archline, productline, frontline } = JSON.parse(fs.readFileSync(path.join(repo, 'pages.json'), 'utf8'));
const { values } = parseArgs({ options: { port: { type: 'string', default: '8080' } } });
const port = Number(values.port);
const app = path.join(repo, 'products/productline/app');

// Tailwind finds its config and its content globs from the working directory, and only the app uses it.
process.chdir(app);

// The frontline mocks (specs/068-frontline) are only served here, never published; frontline's page has their old address (spec 075).
const mocks = `${site}frontline-mocks/`;

// `site` holds the others, so it comes last.
const parts = [
  { base: mocks, config: { configFile: false, root: path.join(repo, 'specs/068-frontline/mocks'), base: mocks, appType: 'mpa', cacheDir: path.join(repo, 'node_modules/.vite-frontline-mocks') } },
  { base: root, config: { configFile: path.join(repo, 'products/eventline/vite.config.mjs') } },
  { base: archline, config: { configFile: path.join(app, 'vite.config.ts'), root: app } },
  // The app's productline mode, with its own cache so the two app servers do not share prebundled files (spec 071 FR-008).
  { base: productline, config: { configFile: path.join(app, 'vite.config.ts'), root: app, mode: 'productline', cacheDir: path.join(app, 'node_modules/.vite-productline') } },
  // The app's frontline mode, with its own cache too (spec 075 FR-022).
  { base: frontline, config: { configFile: path.join(app, 'vite.config.ts'), root: app, mode: 'frontline', cacheDir: path.join(app, 'node_modules/.vite-frontline') } },
  // publicDir gives the products page productline.svg, which build-pages.js copies beside it.
  { base: site, config: { configFile: false, root: path.join(repo, 'pages'), publicDir: path.join(app, 'src/icons'), base: site, appType: 'mpa' } },
];

const server = http.createServer((req, res) => {
  const [pathname] = req.url.split('?');
  const query = req.url.slice(pathname.length);
  const bare = pathname === '/' ? site : parts.find((p) => `${pathname}/` === p.base)?.base;
  if (bare) {
    res.writeHead(302, { Location: bare + query });
    return res.end();
  }
  const part = parts.find((p) => pathname.startsWith(p.base));
  const notFound = () => {
    res.statusCode = 404;
    res.end('Not found');
  };
  if (!part) return notFound();
  part.vite.middlewares(req, res, notFound);
});

// The reload sockets share the port too: each Vite server answers only the one at its own base.
for (const part of parts) {
  part.vite = await createServer({ ...part.config, server: { port, middlewareMode: true, ws: { server } } });
}

server.on('error', (err) => {
  console.error(`dev: ${err.message}`);
  process.exit(1);
});
server.listen(port, () => {
  console.log(`productline  http://localhost:${port}${site}`);
  console.log(`eventline    http://localhost:${port}${root}`);
  console.log(`archline     http://localhost:${port}${archline}`);
  console.log(`app          http://localhost:${port}${productline}`);
  console.log(`frontline    http://localhost:${port}${frontline}`);
  console.log(`mocks        http://localhost:${port}${mocks}`);
});
