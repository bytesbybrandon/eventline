# Feature Specification: Move the site and every reference for the productline repository name

**Feature Directory**: `specs/063-productline-paths`

**Created**: 2026-12-22

**Status**: Clarified

**Input**: User description: "The owner approved renaming the GitHub repository bytesbybrandon/eventline to bytesbybrandon/productline. GitHub Pages then serves the repository at https://bytesbybrandon.github.io/productline/. Serve eventline at /productline/eventline/ exactly as /eventline/ serves it today, serve a small products page at /productline/ that lists eventline only, change the Pages workflow to that layout, fix every base path and address that assumes /eventline/ at the site root, and update every current file that names the old repository or address. Dated historical records stay as written. The rename itself is done outside this change."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - eventline works at its new address (Priority: P1)

A visitor opens https://bytesbybrandon.github.io/productline/eventline/ after the rename.
The landing page, the playground, the app and the docs site work as they work at /eventline/ today, with every asset loading.

**Why this priority**: after the rename GitHub serves nothing at /eventline/, so this is the only address the site has.

**Independent Test**: Build the Pages artifact as `pages.yml` does, serve it so it appears at /productline/, and open the pages in Chromium (SC-001).

**Acceptance Scenarios**:

1. **Given** the built artifact served at /productline/, **When** a visitor opens /productline/eventline/, **Then** the landing page loads with no page errors and no failed requests and the playground draws a board.
2. **Given** the same server, **When** a visitor opens /productline/eventline/app/, **Then** the app loads with no page errors and no failed requests.
3. **Given** the same server, **When** a visitor opens the docs home and deep docs pages under /productline/eventline/docs/, **Then** their styles, scripts and images load and their links between pages resolve.
4. **Given** a share link /productline/eventline/#play=<encoded model> or /productline/eventline/app/#play=<encoded model>, **When** it opens, **Then** the playground or app shows that model.

---

### User Story 2 - A products page at the repository address (Priority: P1)

A visitor opens https://bytesbybrandon.github.io/productline/.
A small page names the products in the repository, which today is eventline only, and links to it.

**Why this priority**: the repository address must not be a 404 once the repository holds more than one product.

**Independent Test**: Open /productline/ on the same local server and follow its link.

**Acceptance Scenarios**:

1. **Given** the served artifact, **When** a visitor opens /productline/, **Then** a page lists eventline with a one-line description and a link to /productline/eventline/.
2. **Given** the products page, **When** it is read, **Then** it names no product other than eventline.

---

### User Story 3 - Nothing current points at the old repository or address (Priority: P1)

A reader of the READMEs, the docs, the site, the package metadata or the workflows finds only the new repository name and the new address.

**Why this priority**: npm provenance checks that the package `repository` field names the repository that publishes it, and every old link stops working after the rename.

**Independent Test**: A test lists the tracked files and fails on the old address or the old repository name outside the historical records (SC-003).

**Acceptance Scenarios**:

1. **Given** `products/eventline/package.json` and `packages/kernel/package.json`, **When** read, **Then** `repository`, `homepage` and `bugs` name `bytesbybrandon/productline` and the new address.
2. **Given** a rule finding printed by the CLI or the app, **When** it links to its rule page, **Then** the link is under https://bytesbybrandon.github.io/productline/eventline/docs/rules/.
3. **Given** the tracked files outside the historical records, **When** the test runs, **Then** no file names `github.io/eventline` or `bytesbybrandon/eventline`.

---

### Edge Cases

- `@productline/kernel` and the `productline` workspace name already use the new word and are not repository references.
- The full address `https://bytesbybrandon.github.io/productline/eventline/...` contains the new root path; it is a full address, not a root path, and the existing root-path test lets it through.
- The products page sits outside the eventline root, so it links to eventline with a relative link and needs no root path.
- The old address /eventline/ is no longer served by this repository after the rename; the owner's site forwards it (see Clarifications).

## Clarifications

### Session 2026-12-22

- Q: Old links: GitHub does not redirect a Pages project site after a repository rename, so what happens to /eventline/ share links, the rule links printed by published eventline-axi versions and the npm README links? → A: They keep working without anything built in this change. The owner's site repository bytesbybrandon.github.io serves a fallback 404.html that forwards /eventline/... to /productline/eventline/..., keeping the path, query and hash; it takes over /eventline/ once the rename frees it. A repository named eventline must never be created, because it would end GitHub's rename forwarding.
- Q: Which comes first, the rename or the merge? → A: The rename, then this PR merges right away so Pages redeploys at the new address.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `pages.json` MUST hold two values: `site`, the path GitHub Pages serves the repository at (`/productline/`), and `root`, the path eventline is served at (`/productline/eventline/`). Every root path in the published site, the docs build and the scripts MUST come from these two values, as `root` does today. Full addresses are exempt from `pages.json` and stay literal, but MUST use the new address: the `og:image` and `twitter:image` meta in `docs-site/astro.config.mjs`, the `isPartOf` URL in `docs-site/scripts/sync-docs.mjs`, the landing page head, `robots.txt`, `sitemap.xml` and the rule link base in `lib/rules/index.js`.
- **FR-002**: `scripts/build-pages.js` MUST assemble the artifact as: the products page at the artifact top, `products/eventline/site/` under the folder that `root` names below `site` (`eventline/`), and `docs-site/dist/` under that folder's `docs/`. The folder MUST be derived from `pages.json`, so the layout and the base paths cannot drift apart. It keeps its existing refusals (output exists, a source is missing, two sources write the same file), and it MUST also refuse, with a message, when `root` does not start with `site` or equals it.
- **FR-003**: A products page source MUST be added at `pages/index.html` in the repository root and copied to the artifact top. It MUST list eventline only, with a one-line description and a relative link to `eventline/`, MUST NOT name or link any other product, and MUST pass the accessibility check and the disclosure scan that already run over the whole artifact.
- **FR-004**: `scripts/a11y.js` MUST serve the artifact at `site` and check every page in it, the products page included.
- **FR-005**: `.github/workflows/pages.yml` and `.github/workflows/ci.yml` MUST build and stage this layout with the same script, and their step names and comments MUST describe it. The disclosure check MUST stay as it is.
- **FR-006**: Every current file that names the old address `https://bytesbybrandon.github.io/eventline/` or the old repository `bytesbybrandon/eventline` MUST name `https://bytesbybrandon.github.io/productline/eventline/` and `bytesbybrandon/productline` instead. This covers the package metadata (`repository`, `homepage`, `bugs`), the READMEs, the docs, the landing page head and footer, `robots.txt`, `sitemap.xml`, the docs site config and sync script, the rule link base in `lib/rules/index.js`, the workflows and `CONTRIBUTING.md`. It also covers the tests that assert old addresses: `products/eventline/test/docs-site.test.js` lines 32, 33, 41 and 75, `products/eventline/test/site.test.js` line 94, and the comment at `test/pages-root.test.js` line 5.
The replacements are exact:
  - `https://bytesbybrandon.github.io/eventline/` becomes `https://bytesbybrandon.github.io/productline/eventline/`.
  - `bytesbybrandon/eventline` becomes `bytesbybrandon/productline` (including `git+https://github.com/bytesbybrandon/productline.git`).
  - Bare root paths in current prose: `/eventline/docs/` becomes `/productline/eventline/docs/`, `/eventline/#play=` becomes `/productline/eventline/#play=`, and `/eventline/app/#play=` becomes `/productline/eventline/app/#play=` (`products/eventline/docs/ARCHITECTURE.md` line 120 and lines 145 and 154).
- **FR-007**: The historical records MUST stay as written, and every file under them is skipped by the tests in FR-008: `specs/`, `archive/`, `bugs/`, `.docs/` and `products/eventline/docs/superpowers/`.
- **FR-008**: A test MUST list the tracked files and, outside the historical records, fail on `github.io/eventline`, on `bytesbybrandon/eventline`, and on a bare `/eventline/` root path (one not preceded by a word character, `.` or `-`, so `products/eventline/` and `github.io/productline/eventline/` pass) in current Markdown and source alike. Its own patterns MUST NOT match itself. The existing root-path test MUST also guard the new `site` value the way it guards `root`.
- **FR-009**: The site tests MUST check the new layout: the `pages.json` values, the folder `build-pages.js` derives and its refusal when `root` is not under `site`, the rule link base in the bundle, and that the products page links only to `eventline/` and names no product other than eventline.
- **FR-013**: Current docs and comments MUST describe the new layout: `products/eventline/docs/ARCHITECTURE.md` lines 104, 145, 152 and 154 (the local preview serves the artifact at `/productline/`), the root `README.md` line on the app served at `/app` and its `scripts` row, the header comments of `scripts/build-pages.js` and `scripts/a11y.js`, and the step names and comments in `pages.yml` and `ci.yml`.
- **FR-014**: `robots.txt` stays in the eventline site where it is today; under a project path it has no effect, as today, and only its sitemap addresses change. `sitemap.xml` lists the `/productline/eventline/` pages; the products page needs no sitemap entry.
- **FR-010**: Generated files MUST be regenerated, never hand-edited: `site/eventline.js` by `node scripts/build-site.js`, and the guarantee goldens by `UPDATE_GOLDENS=1`, whose diff MUST change only the rule link addresses.
- **FR-011**: Share links MUST keep their `#play=` hash format.
- **FR-012**: The change MUST NOT rename the repository, create a repository, push a tag or bump a version.

### Key Entities

- **Pages layout**: `pages.json` `{ site, root }` and the artifact tree `index.html` (products page), `eventline/` (landing page and app), `eventline/docs/` (docs site).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With the artifact built as `pages.yml` builds it and served at /productline/ only, Chromium loads the products page, the landing page (the playground draws a board), the app, the docs home and at least three deep docs pages, and both share link forms, with no page errors and no failed requests.
- **SC-002**: A link crawl over the served artifact, which treats `https://bytesbybrandon.github.io/productline/...` as local, finds zero 404s. A same-host link outside `/productline/` counts as a failure (none should exist). Every in-page anchor, including the rule links such as `docs/rules/#event-naming`, MUST resolve to an element id on its page. Only links to other hosts are left unchecked.
- **SC-003**: The old-reference test passes, and it fails when an old address is added to any current file.
- **SC-004**: `npm test` and `node scripts/a11y.js` pass, and `site/eventline.js` stays at or under 62,500 bytes gzip and `site/diagrams.js` at or under 5,000.

## Assumptions

- `bugs/` is a dated record like `specs/`, as `test/pages-root.test.js` already treats it.
- Forwarding of /eventline/ is handled by bytesbybrandon.github.io and is not built here.
- These follow-ups belong to the owner and are outside this change: the npmjs.com trusted publisher for both packages must name `bytesbybrandon/productline` before the next publish; the Search Console property and its verification move to the new address and are verified again by the owner; published CLI versions keep printing the old rule links, which the forwarding covers, until the next release.
