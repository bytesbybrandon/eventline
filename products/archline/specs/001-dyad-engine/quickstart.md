# Quickstart: Adopt the Dyad engine

1. `npm ci`, then `node --test`: everything passes, including goldens, decider codes, codec, `.arch`, adapters, vendor parity and CLI.
2. `node bin/archline.mjs import-eventline test/fixtures/contexts.dsl > doc.json` (in a scratch folder), then `node bin/archline.mjs view doc.json`: prints a view; `doc.json` holds only `version`, `arch`, `draft`, `requirements`, `positions`.
3. Edit `doc.json` to `"version": 4` and run `view` again: exits 1 with `document-version-unsupported`.
4. Serve the repository root, open `/site/`, import an example, record a requirement, toggle EDA, create and open a share link: each works.
5. Read the PR's difference table: every row marked intended, fixed or deferred, with eventline 1.21.0 to 1.22.0 differences listed separately.
6. After merge: `docs-steward maintain`.
