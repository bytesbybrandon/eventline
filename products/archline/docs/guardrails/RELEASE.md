# Release

- Before any public release: run `@open-source-readiness`, disclosure review, and owner go-live approval.
- No hosted storage/auth; no secrets.

## Go-live

- 2026-12-22: the owner approved go-live ("keep going until we're deployed", spec 010 owner decision 8).
- The browser app in `app/` is published on GitHub Pages at https://bytesbybrandon.github.io/productline/archline/ by spec 010 phase 6 (issue #232).
- 2026-12-25: the owner accepted publishing the npm package as `archline-axi` (roadmap question 1).
- The first version is published by hand; later versions are published from a tag `archline-axi@<version>` by `.github/workflows/publish.yml`, which first checks that its pinned eventline-axi and kernel are on npm and runs the packed package from an empty folder.
