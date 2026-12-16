# Feature Specification: Link the app from the landing page and give each thing one name

**Feature Directory**: `specs/031-app-link`

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "Issue #132 (https://github.com/bytesbybrandon/eventline/issues/132): the landing page has no direct way to open the modeling app, and the site uses "Playground" for two different things. Make the app reachable from the landing page without scrolling, and use one name for each thing everywhere. Keep `#play=<base64url>` share links working on both pages, keep the WCAG 2.2 AA check passing, and leave `site/eventline.js` unchanged." Rider approved by the owner: close the docs site's five open Dependabot alerts in `docs-site/package-lock.json` (astro, css-what).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open the app from the top of the landing page (Priority: P1)

A returning visitor lands on `/eventline/` and wants to keep modeling in the app, which saves models, has practice mode and shares a model as a link.
Today the only link to the app is the "Open in the app" button inside the embedded section, so the visitor has to scroll to it first.

**Why this priority**: The app is what returning visitors want, and the landing page hides it.

**Independent Test**: Load `site/index.html` at a wide and a narrow width, and find a link to `app/` in the first screen without scrolling.

**Acceptance Scenarios**:

1. **Given** the landing page at 1280 px wide, **When** it loads, **Then** a link to the app is visible in the first screen without scrolling.
2. **Given** the landing page at 375 px wide, where the top bar hides its section links, **When** it loads, **Then** a link to the app is still visible in the first screen without scrolling.
3. **Given** a keyboard user, **When** they tab from the skip link, **Then** they reach the app link before any content below the hero.

---

### User Story 2 - One name for each thing (Priority: P1)

A visitor reads "Playground" in the docs header, follows it, and lands in the app, while "Playground" on the landing page scrolls to the embedded section.
After this change, the app has one name and the embedded section has one name, and every page, doc and link uses them.

**Why this priority**: Two meanings for one word send visitors to the wrong place.

**Independent Test**: Search the shipped pages and docs for the user-visible word "Playground" and for each link to `app/`, and check that each label uses "App", "Open the app", "Open in the app" or "Try it".

**Acceptance Scenarios**:

1. **Given** the docs site header, **When** a visitor reads its link to `/eventline/app/`, **Then** the label reads "App".
2. **Given** a docs code block with a model, **When** a visitor reads its link to `/eventline/app/#play=...`, **Then** the label reads "Open in the app".
3. **Given** the landing page, **When** a visitor reads the top bar, hero, section heading and footer, **Then** links to the section read "Try it" or "Write your own" and links to the app read "Open the app" or "App".
4. **Given** the README, `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md`, `CONTRIBUTING.md` and the docs home, **When** they mention the app or the section in prose, **Then** they say "the app" (or "the eventline app") and "Try it".

---

### User Story 3 - Share links keep working (Priority: P1)

Someone who saved or posted a `/eventline/#play=<base64url>` or `/eventline/app/#play=<base64url>` link opens it after this change and sees the same model.

**Why this priority**: Shared links are public and cannot be updated after the fact.

**Independent Test**: Open both link shapes with a known model and check the editor holds that model's text.

**Acceptance Scenarios**:

1. **Given** a `/eventline/#play=<base64url>` link, **When** it opens, **Then** the landing page loads that model into its editor, as today.
2. **Given** a `/eventline/app/#play=<base64url>` link, **When** it opens, **Then** the app opens that model as a draft, as today.
3. **Given** a bare `/eventline/#play` link, **When** it opens, **Then** the page scrolls to the section, as today.

---

### User Story 4 - The docs site has no known vulnerable dependencies (Priority: P2)

The owner approved closing the five open Dependabot alerts on `docs-site/package-lock.json` in this change.

**Why this priority**: It rides along with the docs header edit; it is not part of the issue.

**Independent Test**: after merge, `gh api repos/bytesbybrandon/eventline/dependabot/alerts` shows alerts #1 and #2 closed, and the docs site builds.

**Acceptance Scenarios**:

1. **Given** the updated lock file, **When** the docs site builds, **Then** it builds without errors and its tests pass.
2. **Given** the updated lock file, **When** Dependabot rescans, **Then** the astro alerts (#1, #2) close.
3. **Given** the updated lock file, **When** Dependabot rescans, **Then** the PR explains why the css-what alerts (#3, #4, #5) stay open.

---

### Edge Cases

- The section's anchor id stays `play` whatever its visible name becomes, because `/eventline/#play` and `/eventline/#play=...` links depend on it (`site/playground.js` reads `#play`, and `test/app-session.test.js` checks the app's handling of it).
- Below 1000 px the top bar hides its section links (`.bar__nav { display: none; }` in `site/site.css`) and keeps only the mark and the main call to action, so a top bar nav link alone does not make the app reachable on phones.
- The "Open in the app" button inside the section carries the current model to the app; it stays.
- The copy-status hint near the run command says "write your own in the playground"; it follows the section name.
- Historical records (`specs/0xx-*`, `docs/superpowers/`) keep their wording; they describe the past.

## Clarifications

### Session 2026-12-16

- Q: Where does the landing page link the app? → A: The top bar's main button (the only top bar item shown below 1000 px) and the footer.
- Q: What happens to the embedded section? → A: It stays, renamed "Try it", keeps `id="play"` and keeps its "Open in the app" button.
- Q: What is the one name for the app? → A: "app": the docs header reads "App", buttons read "Open the app", docs code blocks read "Open in the app", and prose says "the app" or "the eventline app".
- Q: What do the calls to action do? → A: The top bar's "Write one" becomes "Open the app" and goes to `app/`; the hero's "Write your own" stays on the section; the footer gets "Try it" (section) and "App" (app).
- Q: How far does the Dependabot rider go? → A: Move astro to 7.4.7 or later within major 7, closing alerts #1 and #2; leave the three css-what alerts open, not dismissed, and say why in the PR.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The landing page MUST link the app from the top bar's main button, which is visible in the first screen at wide and narrow widths, and from the footer.
- **FR-002**: The landing page MUST keep the embedded section, named "Try it" in the top bar nav, the footer and the copy-status hint, and MUST keep its "Open in the app" button.
- **FR-003**: The app MUST have one user-visible name, and every label and prose mention of it MUST use that name: the landing page, the app's own page title, the docs header, the docs home, the docs code-block links, the README, `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md` and `CONTRIBUTING.md`. The name is "app": the docs header label is "App", buttons read "Open the app", docs code-block links read "Open in the app", and prose says "the app" or "the eventline app".
- **FR-004**: The top bar's main call to action ("Write one" today) MUST read "Open the app" and link to `app/`; the hero's "Write your own" MUST keep linking to `#play`; the footer MUST link "Try it" to `#play` and "App" to `app/`.
- **FR-005**: The section's element id MUST stay `play`, and `/eventline/#play`, `/eventline/#play=<base64url>` and `/eventline/app/#play=<base64url>` links MUST open as they do today.
- **FR-006**: Only user-visible text and links MAY change; internal names MUST stay: `site/playground.js`, `site/playground.css`, `window.EventlinePlayground`, the `pg-*` classes and ids, `openInPlayground` and `playgroundHref`.
- **FR-007**: `lib/` and `site/eventline.js` MUST NOT change.
- **FR-008**: The landing page, the app and the docs site MUST pass the WCAG 2.2 AA check (`node scripts/a11y.js`) with no new serious or critical violations.
- **FR-009**: Every link to the app MUST be a real link (`<a href>`) to `app/` (landing page) or `/eventline/app/` (docs), so it works without script and in a new tab.
- **FR-010**: Tests that assert on the changed ids and text MUST be updated, and a test MUST assert that the top bar's main button and the footer link the app, and that the docs header and code-block links read "App" and "Open in the app".
- **FR-011**: `docs-site/package-lock.json` MUST move astro to 7.4.7 or later within major 7, and only `docs-site/package.json` and `docs-site/package-lock.json` MAY change for this. The three css-what alerts (#3, #4, #5) stay open and are not dismissed: svgo 4.1.0 (the latest svgo, required by astro) needs css-what ^7 through css-select ^6, so css-what 8.1.0 is out of reach without forcing a major version; the PR says so.

### Key Entities

- **The app**: `site/app/`, served at `/eventline/app/`; writes, checks, draws, saves and shares models.
- **The section**: the landing page's embedded editor, `<section id="play">` in `site/index.html`, a first try that does not save.
- **Share link**: a URL ending in `#play=<base64url of the model text>`, on either page.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280 px and 375 px wide, the landing page shows a link to `app/` in the first screen without scrolling.
- **SC-002**: No shipped page or current doc uses "Playground" for the app, and no shipped page uses two different names for the section.
- **SC-003**: `npm test` passes, the site build (`node scripts/build-site.js`) leaves no diff, and `site/eventline.js` is byte-identical to `main`.
- **SC-004**: `node scripts/a11y.js` reports zero serious or critical violations on the landing page and the app.
- **SC-005**: The docs site builds, and the astro Dependabot alerts (#1, #2) close after merge.

## Assumptions

- "Without scrolling" means visible in the first screen at 1280 by 800 and 375 by 667.
- The app's own page needs no link back to the section; its brand link to the landing page stays.
- References to the file `site/playground.js` (for example "the playground highlighter" in `CONTRIBUTING.md`) are about code, not the user-facing section; they are reworded only where a reader would take them to mean the section or the app.
- `docs/superpowers/` and earlier `specs/` folders are historical and keep their wording.
