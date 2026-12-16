# Requirements Checklist: app link and naming

**Purpose**: Check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec list every user-visible place that names the app or the section (landing page top bar, hero, section, copy-status hint, footer, app title, docs header, docs home, docs code-block links, README, ARCHITECTURE, PERFORMANCE-STANDARDS, CONTRIBUTING)? [Completeness, FR-003]
- [x] CHK002 Does the spec say what happens to every landing page link that points at `#play` today ("Playground" nav, "Write one", "Write your own", copy-status hint, footer)? [Completeness, FR-002, FR-004]
- [x] CHK003 Are the internal names that must not change listed explicitly? [Completeness, FR-006]
- [x] CHK004 Does the spec name the tests that assert on the changed ids and text, and what a new test must check? [Completeness, FR-010]

## Clarity

- [x] CHK005 Is "without scrolling" defined with concrete viewport sizes? [Clarity, Assumptions, SC-001]
- [x] CHK006 Is the exact label text given for each changed link and button? [Clarity, FR-001 to FR-004]
- [x] CHK007 Is the scope of the Dependabot rider stated as exact versions, alert numbers and files allowed to change? [Clarity, FR-011]

## Consistency

- [x] CHK008 Do the user stories, functional requirements and clarifications use the same names ("app", "App", "Open the app", "Open in the app", "Try it") with no leftover "agreed name" placeholders? [Consistency]
- [x] CHK009 Is the narrow-width behavior (nav hidden below 1000 px) consistent with FR-001's choice of the top bar's main button as the first-screen app link? [Consistency, Edge Cases, FR-001]
- [x] CHK010 Is the treatment of historical records (`specs/`, `docs/superpowers/`) consistent between Edge Cases and Assumptions? [Consistency]

## Acceptance Criteria Quality

- [x] CHK011 Can SC-002 ("no shipped page or current doc uses Playground for the app") be checked by a defined search, with the files in and out of scope named? [Measurability, SC-002]
- [ ] CHK012 Is the accessibility criterion tied to a named command and threshold? [Measurability, FR-008, SC-004] (Reviewer: SC-004's staging steps fail as written, because `cp -r site/. disclosure/pages/` errors with "No such file or directory" unless `mkdir -p disclosure/pages` runs first, as it does in `.github/workflows/ci.yml`.)
- [x] CHK013 Is "site/eventline.js unchanged" stated as a checkable comparison? [Measurability, SC-003]

## Scenario and Edge Case Coverage

- [x] CHK014 Are all three share-link shapes (`/eventline/#play`, `/eventline/#play=...`, `/eventline/app/#play=...`) covered by acceptance scenarios? [Coverage, User Story 3, FR-005]
- [x] CHK015 Is keyboard access to the new app link covered? [Coverage, User Story 1]

## Dependencies and Assumptions

- [x] CHK016 Is the reason the css-what alerts stay open stated with the dependency chain, so a reader can verify it? [Assumption, FR-011]
