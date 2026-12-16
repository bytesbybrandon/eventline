# Requirements Checklist: app link and naming

**Purpose**: Check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec list every user-visible place that names the app or the section (landing page top bar, hero, section, copy-status hint, footer, app title, docs header, docs home, docs code-block links, README, ARCHITECTURE, PERFORMANCE-STANDARDS, CONTRIBUTING)? [Completeness, FR-003] (Reviewer: The hero console's existing label "Try it. Sample data, running in your browser." (`site/index.html` line 64) and the section heading "Now you write one." are not listed, so the new section name collides with an unlisted "Try it" and the heading's fate is unstated (FR-002, FR-003).)
- [x] CHK002 Does the spec say what happens to every landing page link that points at `#play` today ("Playground" nav, "Write one", "Write your own", copy-status hint, footer)? [Completeness, FR-002, FR-004]
- [x] CHK003 Are the internal names that must not change listed explicitly? [Completeness, FR-006]
- [ ] CHK004 Does the spec name the tests that assert on the changed ids and text, and what a new test must check? [Completeness, FR-010] (Reviewer: FR-010 names no test file, and no current test asserts "Playground", "Write one" or a changed id, so the spec should say so and name `test/playground.test.js` ("the homepage links to the app") and `test/docs-site.test.js` as the files to extend.)

## Clarity

- [x] CHK005 Is "without scrolling" defined with concrete viewport sizes? [Clarity, Assumptions, SC-001]
- [ ] CHK006 Is the exact label text given for each changed link and button? [Clarity, FR-001 to FR-004] (Reviewer: The copy-status hint's new wording, the section heading and the docs home button ("Open the modeling app" in `Hub.astro`) have no exact label, only the general rule in FR-003.)
- [x] CHK007 Is the scope of the Dependabot rider stated as exact versions, alert numbers and files allowed to change? [Clarity, FR-011]

## Consistency

- [ ] CHK008 Do the user stories, functional requirements and clarifications use the same names ("app", "App", "Open the app", "Open in the app", "Try it") with no leftover "agreed name" placeholders? [Consistency] (Reviewer: User Story 2's Independent Test omits "Write your own", which Acceptance Scenario 3 and FR-004 keep, and User Story 4's title promises no known vulnerable dependencies while FR-011 leaves three alerts open.)
- [x] CHK009 Is the narrow-width behavior (nav hidden below 1000 px) consistent with FR-001's choice of the top bar's main button as the first-screen app link? [Consistency, Edge Cases, FR-001]
- [x] CHK010 Is the treatment of historical records (`specs/`, `docs/superpowers/`) consistent between Edge Cases and Assumptions? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK011 Can SC-002 ("no shipped page or current doc uses Playground for the app") be checked by a defined search, with the files in and out of scope named? [Measurability, SC-002] (Reviewer: SC-002 gives no search command and no file list; the Independent Test's word search would also hit internal names that FR-006 keeps, such as `window.EventlinePlayground` in shipped JS.)
- [ ] CHK012 Is the accessibility criterion tied to a named command and threshold? [Measurability, FR-008, SC-004] (Reviewer: `node scripts/a11y.js` exits 2 without a directory argument (CI runs `node scripts/a11y.js disclosure/pages` after staging the docs build), and FR-008 includes the docs site while SC-004 names only the landing page and the app.)
- [x] CHK013 Is "site/eventline.js unchanged" stated as a checkable comparison? [Measurability, SC-003]

## Scenario and Edge Case Coverage

- [x] CHK014 Are all three share-link shapes (`/eventline/#play`, `/eventline/#play=...`, `/eventline/app/#play=...`) covered by acceptance scenarios? [Coverage, User Story 3, FR-005]
- [x] CHK015 Is keyboard access to the new app link covered? [Coverage, User Story 1]

## Dependencies and Assumptions

- [ ] CHK016 Is the reason the css-what alerts stay open stated with the dependency chain, so a reader can verify it? [Assumption, FR-011] (Reviewer: The chain omits that svgo 4.1.0 depends on css-what ^7 directly, not only through css-select ^6, and css-select 7.0.0 (css-what ^8) now exists, so the stated path alone does not prove the block (FR-011).)
