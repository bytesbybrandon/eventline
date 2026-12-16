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
3. **Given** a keyboard user at the start of the page, **When** they press Tab, **Then** they reach "Open the app" in the top bar after the skip link, the eventline mark, the nav links (shown above 1000 px) and the Event log button, before any content in `<main>`; no extra app link is added where the skip link lands.
4. **Given** the landing page at 375 px wide, **When** it loads, **Then** "Open the app" fits on one line inside the top bar, with no wrapping and no horizontal overflow.

---

### User Story 2 - One name for each thing (Priority: P1)

A visitor reads "Playground" in the docs header, follows it, and lands in the app, while "Playground" on the landing page scrolls to the embedded section.
After this change, the app has one name and the embedded section has one name, and every page, doc and link uses them.

**Why this priority**: Two meanings for one word send visitors to the wrong place.

**Independent Test**: Run the SC-002 search, and check that each link to the section reads "Write one" or "Write your own" and each link to the app reads "App", "Open the app" or "Open in the app".

**Acceptance Scenarios**:

1. **Given** the docs site header, **When** a visitor reads its link to `/eventline/app/`, **Then** the label reads "App".
2. **Given** a docs code block with a model, **When** a visitor reads its link to `/eventline/app/#play=...`, **Then** the label reads "Open in the app".
3. **Given** the landing page, **When** a visitor reads the top bar, hero, section heading and footer, **Then** links to the section read "Write one" or "Write your own" and links to the app read "Open the app" or "App".
4. **Given** the README, `docs/ARCHITECTURE.md`, `PERFORMANCE-STANDARDS.md`, `CONTRIBUTING.md` and the docs home, **When** they mention the app or the section in prose, **Then** they use the exact text FR-003 gives for each line.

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

### User Story 4 - Close the two astro alerts and explain the three css-what alerts (Priority: P2)

The owner approved a rider on the five open Dependabot alerts on `docs-site/package-lock.json`: close the two astro alerts in this change, and leave the three css-what alerts open with the reason in the PR.

**Why this priority**: It rides along with the docs header edit; it is not part of the issue.

**Independent Test**: after merge, `gh api repos/bytesbybrandon/eventline/dependabot/alerts` shows alerts #1 and #2 closed, and the docs site builds.

**Acceptance Scenarios**:

1. **Given** the updated lock file, **When** the docs site builds, **Then** it builds without errors and its tests pass.
2. **Given** the updated lock file, **When** Dependabot rescans, **Then** the astro alerts (#1, #2) close.
3. **Given** the updated lock file, **When** Dependabot rescans, **Then** the css-what alerts (#3, #4, #5) stay open and are not dismissed.
4. **Given** the PR, **When** a reader opens its body, **Then** it states the dependency chain that keeps css-what below 8.1.0.

---

### Edge Cases

- The section's anchor id stays `play` whatever its visible name becomes, because `/eventline/#play` and `/eventline/#play=...` links depend on it (`site/playground.js` reads `#play`, and `test/app-session.test.js` checks the app's handling of it).
- Below 1000 px the top bar hides its section links (`.bar__nav { display: none; }` in `site/site.css`) and keeps only the mark and the main call to action, so a top bar nav link alone does not make the app reachable on phones.
- The "Open in the app" button inside the section carries the current model to the app; it stays.
- The copy-status hint near the run command says "write your own in the playground"; it becomes "write your own" (FR-002).
- The hero console's label "Try it. Sample data, running in your browser." (`site/index.html`, `#console-h`) is a different thing and stays as it is.
- The section heading "Now you write one." stays as it is; the new section name "Write one" matches it.
- Historical records (`specs/0xx-*`, `docs/superpowers/`) keep their wording; they describe the past.

## Clarifications

### Session 2026-12-16

- Q: Where does the landing page link the app? → A: The top bar's main button (the only top bar item shown below 1000 px) and the footer.
- Q: What happens to the embedded section? → A: It stays, called "Write one" in the top bar nav and the footer (matching its heading "Now you write one." and the hero's "Write your own"), keeps `id="play"` and keeps its "Open in the app" button; the hero console keeps its "Try it. Sample data, running in your browser." label. This replaces an earlier answer that named the section "Try it".
- Q: What is the one name for the app? → A: "app": the docs header reads "App", buttons read "Open the app", docs code blocks read "Open in the app", and prose says "the app" or "the eventline app".
- Q: What do the calls to action do? → A: The top bar's "Write one" becomes "Open the app" and goes to `app/`; the hero's "Write your own" stays on the section; the footer gets "Write one" (section) and "App" (app).
- Q: How far does the Dependabot rider go? → A: Move astro to 7.4.7 or later within major 7, closing alerts #1 and #2; leave the three css-what alerts open, not dismissed, and say why in the PR.
- Q: What does the top bar button show on phones narrower than 375 px, where "Open the app" clips at 320 px? → A: Below 361 px wide the button visibly shows "app" while its accessible name stays "Open the app" (the visible text is contained in the name).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The landing page MUST link the app from the top bar's main button, which is visible in the first screen at wide and narrow widths, and from the footer.
- **FR-002**: The landing page MUST keep the embedded section with `id="play"`, its heading "Now you write one." and its "Open in the app" button. In `site/index.html` the top bar nav link "Playground" MUST read "Write one", the footer link "Playground" MUST read "Write one", and the copy-status hint's link "write your own in the playground" MUST read "write your own"; all three keep `href="#play"`.
- **FR-003**: The app MUST be called "app" in every label and prose mention, and the section "the Write one section" in prose. Exact changes:
  - `docs-site/src/components/Header.astro`: link text "Playground" becomes "App".
  - `docs-site/src/components/Hub.astro`: button "Open the modeling app" becomes "Open the app".
  - `docs-site/src/code/open-in-playground.mjs`: the link text and the plugin `name` string "Open in playground" become "Open in the app", and its two comments say "Open in the app".
  - `README.md`: "the [modeling app](...)" becomes "the [eventline app](...)".
  - `docs/ARCHITECTURE.md`: the heading "## The modeling app" becomes "## The app"; "also gets an Open in playground link" becomes "also gets an Open in the app link"; "The homepage playground's "Open in the app" link and the docs' playground links" becomes "The Write one section's "Open in the app" button and the docs' Open in the app links"; "The playground on the landing page" becomes "The Write one section on the landing page"; "It reuses the playground's code" becomes "It reuses `site/playground.js`"; the lines that say "the playground" for behavior shared by the section and the app ("The playground shows the findings", "in the playground editor", "The playground's diagram tabs") say "the editor"; "the playground's bundle" says "the browser bundle".
  - `PERFORMANCE-STANDARDS.md`: "the playground and the modeling app" becomes "the Write one section and the app", and "the playground and app edit loop" becomes "the Write one section and app edit loop".
  - `CONTRIBUTING.md`: "writes it into the playground highlighter" becomes "writes it into the editor highlighter in `site/playground.js`".
  - `site/app/index.html`: the title "eventline app" already uses the name and stays.
- **FR-004**: The top bar's main call to action ("Write one" today) MUST read "Open the app" and link to `app/`; the hero's "Write your own" MUST keep linking to `#play`; the footer MUST link "Write one" to `#play` and "App" to `app/`. "Open the app" MUST fit on one line in the top bar at 375 px, with no wrapping and no horizontal overflow of the page. Below 361 px wide the button MUST visibly read "app" and keep the accessible name "Open the app", and MUST stay inside the viewport at 320 px.
- **FR-005**: The section's element id MUST stay `play`, and `/eventline/#play`, `/eventline/#play=<base64url>` and `/eventline/app/#play=<base64url>` links MUST open as they do today.
- **FR-006**: Only user-visible text and links MAY change; internal names MUST stay: the files `site/playground.js`, `site/playground.css` and `docs-site/src/code/open-in-playground.mjs`, `window.EventlinePlayground`, the `pg-*` classes and ids, `openInPlayground` and `playgroundHref`.
- **FR-007**: `lib/` and `site/eventline.js` MUST NOT change.
- **FR-008**: The landing page, the app and the docs site MUST pass the WCAG 2.2 AA check as CI runs it (see SC-004) with zero serious or critical violations.
- **FR-009**: Every link to the app MUST be a real link (`<a href>`) to `app/` (landing page) or `/eventline/app/` (docs), so it works without script and in a new tab.
- **FR-010**: No existing test asserts "Playground", "Write one", "Open the modeling app", "Open in playground" or any changed id, so no existing assertion changes. `test/playground.test.js` ("the homepage links to the app and the sitemap lists it") MUST be extended to assert that the top bar's `.cta--bar` link reads "Open the app" with `href="app/"`, the footer has "App" to `app/` and "Write one" to `#play`, and `id="play"` remains. `test/docs-site.test.js` MUST be extended to assert that `Header.astro` labels its `/eventline/app/` link "App" and that the code-block link text is "Open in the app".
- **FR-011**: `docs-site/package-lock.json` MUST move astro to 7.4.7 or later within major 7, and only `docs-site/package.json` and `docs-site/package-lock.json` MAY change for this. `@astrojs/starlight` stays at `^0.42.10`. The three css-what alerts (#3, #4, #5) stay open and are not dismissed: astro 7 requires svgo ^4.1.0, svgo 4.1.0 is the latest svgo and depends on css-what ^7 directly (and on css-select ^6, which also needs css-what ^7), so even though css-select 7.0.0 allows css-what ^8, svgo's own direct range keeps css-what below 8.1.0 without forcing a major version; the PR body says so.

### Key Entities

- **The app**: `site/app/`, served at `/eventline/app/`; writes, checks, draws, saves and shares models.
- **The section**: the landing page's embedded editor, `<section id="play">` in `site/index.html`, a first try that does not save.
- **Share link**: a URL ending in `#play=<base64url of the model text>`, on either page.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280 px and 375 px wide, the landing page shows "Open the app" (`href="app/"`) in the first screen without scrolling, on one line, with no horizontal overflow.
- **SC-002**: This search prints nothing: `grep -nHiE "playground|modeling app" site/index.html site/app/index.html docs-site/src/components/Header.astro docs-site/src/components/Hub.astro docs-site/src/code/open-in-playground.mjs README.md docs/ARCHITECTURE.md PERFORMANCE-STANDARDS.md CONTRIBUTING.md | sed -E 's/playground\.(js|css)|EventlinePlayground|pg-[a-z-]+|openInPlayground|playgroundHref|open-in-playground//g' | grep -iE "playground|modeling app"`. The `sed` strips only the internal names FR-006 keeps, so a line such as the docs header's `class="pg-cta"` link is still checked for its label; `specs/` and `docs/superpowers/` are out of scope.
- **SC-003**: `npm test` passes, the site build (`node scripts/build-site.js`) leaves no diff, and `site/eventline.js` is byte-identical to `main`.
- **SC-004**: Staged the way CI stages it (`npx playwright install chromium` on a fresh machine, `npm run build` in `docs-site/`, then `mkdir -p disclosure/pages`, `cp -r site/. disclosure/pages/` and `cp -r docs-site/dist disclosure/pages/docs`), `node scripts/a11y.js disclosure/pages` reports zero serious or critical violations across the landing page, the app and the docs site.
- **SC-005**: The docs site builds, and the astro Dependabot alerts (#1, #2) close after merge.

## Assumptions

- "Without scrolling" means visible in the first screen at 1280 by 800 and 375 by 667.
- The app's own page needs no link back to the section; its brand link to the landing page stays.
- References to the file `site/playground.js` (for example "the playground highlighter" in `CONTRIBUTING.md`) are about code, not the user-facing section; they are reworded only where a reader would take them to mean the section or the app.
- `docs/superpowers/` and earlier `specs/` folders are historical and keep their wording.
- The docs-steward refresh of `.documentation/project.json` is deferred to #97 and not part of this change.
