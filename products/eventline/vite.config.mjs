// The eventline site's dev server (spec 066): `npm run dev` serves site/ with live reload.
// Vite only serves files; scripts/build-site.js stays the one bundler of lib/ for the browser.
import fs from 'node:fs';
import path from 'node:path';
import { liveReload } from './scripts/live-reload.mjs';

const here = import.meta.dirname;
// The address the live site uses, written only in pages.json.
const { root: base } = JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'pages.json'), 'utf8'));

/* The config, from the plugin's options; the tests pass a stub build script and a temporary site/ and lib/. */
export function devConfig({ script, site = path.join(here, 'site'), lib } = {}) {
  return {
    root: site,
    base,
    appType: 'mpa',
    server: { port: 5173, host: 'localhost', strictPort: true },
    plugins: [liveReload({ script, site, lib })],
  };
}

export default devConfig();
