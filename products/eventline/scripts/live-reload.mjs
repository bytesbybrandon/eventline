// The dev server's live reload (spec 066): every reload the page gets comes from this plugin.
// The site loads plain scripts, not modules, so each change reloads the page rather than swapping a module.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { normalizePath } from 'vite';

const here = import.meta.dirname;
// Required, not imported: Vite bundles a config's imports, and build-site.js would pull lib/ into that bundle.
const { OUTPUTS } = createRequire(import.meta.url)('./build-site.js');
const OWN = new Set(OUTPUTS);

const inside = (file, dir) => {
  const r = path.relative(dir, file);
  return r !== '' && !r.startsWith('..') && !path.isAbsolute(r);
};

/* Redirects the base, or a directory below it, asked for without its slash to the slash form, as GitHub Pages does.
 * The decoded path must stay inside site/ before it is looked up. */
function slashRedirect(base, site) {
  return (req, res, next) => {
    const q = req.url.indexOf('?');
    const pathname = q < 0 ? req.url : req.url.slice(0, q);
    if (pathname.endsWith('/') || !`${pathname}/`.startsWith(base)) return next();
    let dir;
    try {
      dir = path.resolve(site, decodeURIComponent(pathname.slice(base.length)));
    } catch {
      return next();
    }
    if (dir !== site && !inside(dir, site)) return next();
    if (!fs.existsSync(path.join(dir, 'index.html'))) return next();
    res.statusCode = 301;
    res.setHeader('Location', `${pathname}/${q < 0 ? '' : req.url.slice(q)}`);
    res.end();
  };
}

/* A site/ change reloads the page. A lib/ change runs the build script; builds queue with at most one pending.
 * While builds run, changes to the build's OUTPUTS are the build's, and any other site/ change is remembered.
 * When the queue drains, the page reloads once if the last build succeeded or a site/ file was edited.
 * Watcher events for the build's writes can arrive after it ends, so each output's mtime and size are recorded
 * then, and a later event for an output that still matches is the build's too. */
export function liveReload({
  script = path.join(here, 'build-site.js'),
  site = path.join(here, '..', 'site'),
  lib = path.join(here, '..', 'lib'),
} = {}) {
  let send;
  let building = false;
  let pending = false;
  let edited = false;
  let snapshot = new Map();
  const stamp = (p) => {
    try {
      const s = fs.statSync(path.join(site, p));
      return `${s.mtimeMs}:${s.size}`;
    } catch {
      return null;
    }
  };
  const reload = () => send({ type: 'full-reload' });
  const build = () => {
    building = true;
    spawn(process.execPath, [script], { cwd: path.dirname(script), stdio: 'inherit' }).on('exit', (code) => {
      if (pending) {
        pending = false;
        return build();
      }
      building = false;
      snapshot = new Map(OUTPUTS.map((p) => [p, stamp(p)]));
      if (code !== 0) console.error(`${path.basename(script)} failed; the page keeps the last good build.`);
      if (code === 0 || edited) reload();
      edited = false;
    });
  };
  return {
    name: 'eventline-live-reload',
    configureServer(server) {
      const hot = server.environments.client.hot;
      send = hot.send.bind(hot);
      // Vite sends its own full reload, with a path, for an .html change; only this plugin's reloads go out.
      hot.send = (payload, ...rest) => {
        if (payload && payload.type === 'full-reload' && payload.path) return;
        return send(payload, ...rest);
      };
      server.watcher.add(lib);
      server.middlewares.use(slashRedirect(server.config.base, site));
    },
    hotUpdate({ file }) {
      if (this.environment.name !== 'client') return;
      if (inside(file, lib)) {
        if (building) pending = true;
        else build();
        return [];
      }
      if (!inside(file, site)) return;
      const p = normalizePath(path.relative(site, file));
      if (building) {
        if (!OWN.has(p)) edited = true;
      } else if (!(OWN.has(p) && snapshot.has(p) && snapshot.get(p) === stamp(p))) {
        reload();
      }
      return [];
    },
  };
}
