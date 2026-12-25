# Quickstart: dev server with live reload

Prerequisites: Node 22 and `npm ci` at the repository root.

1. Run `npm run dev` in `products/eventline`.
   Expected: Vite prints `http://localhost:5173/productline/eventline/`.
2. Open that address, then `app/` below it.
   Expected: the landing page, then the modeling app; the base and `app` without the slash redirect to the slash form.
3. Edit the `<title>` in `site/index.html` with the landing page open.
   Expected: the page reloads with the new title.
4. With the app open, add an export to `lib/index.js`.
   Expected: the terminal prints the `site:` line of `build-site.js`, then the page reloads and `window.eventline` has the export.
5. Break `lib/index.js` with a syntax error.
   Expected: the terminal prints the build error, the server keeps running, and the page does not reload.
6. Revert both edits, wait for the rebuild, and stop the server with Ctrl+C.
   Expected: `git status` shows no change in `site/`.
7. Start a second `npm run dev` while the first runs.
   Expected: it stops with an error and does not start on another port.
8. Run `npm test` from the root.
