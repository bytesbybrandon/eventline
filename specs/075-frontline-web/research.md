# Research: a live frontline page on the site

## R1: How to bundle an ESM engine with CommonJS eventline

- Decision: Vite's library build, one IIFE, minified, committed.
- Rationale: the root already has `vite` 8 as a dev dependency, and it follows ESM and CommonJS, package exports and the `require` of `package.json` in eventline's `lib/rules/extensions.js`.
  eventline's own bundler in `products/eventline/scripts/build-site.js` reads CommonJS only, and `src/` is ESM.
- Evidence: a prototype in scratch built 246,425 bytes, 78,711 gzip, whose `report` and `html` equalled the CLI's on all six fixtures in `node:vm`.
- Rejected: reusing `site/eventline.js`, whose extension stub throws for frontline's `front` rules; a CI build step, since the eventline bundles are committed and checked by tests instead.

## R2: Which eventline the bundle holds

- Decision: the one `products/frontline` resolves, the CLI's pin `eventline-axi` 1.29.0, not the workspace's 1.30.0.
- Rationale: the page must print what `frontline-axi` prints; the same resolution is the only way the parity test can hold.

## R3: Keeping the page and the CLI equal

- Decision: run the committed bundle in `node:vm` on every fixture and compare with the CLI's own functions and TOON output.
- Rationale: it tests the shipped file, not the source, so it is also the stale check, as eventline's `test/site.test.js` does for its bundles.

## R4: The wireframe

- Decision: `<iframe sandbox="" srcdoc>`.
- Rationale: the wireframe is a whole HTML page from model text; an empty sandbox gives it no script, no forms and no same-origin access. Its only links are `#L<n>` fragments inside the page.
