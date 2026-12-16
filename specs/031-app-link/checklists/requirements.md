# Requirements Checklist: app link and naming

**Purpose**: Check that the spec's requirements are complete, clear, consistent and testable before planning.
**Created**: 2026-12-16
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec list every user-visible place that names the app or the section (landing page top bar, hero, section, copy-status hint, footer, app title, docs header, docs home, docs code-block links, README, ARCHITECTURE, PERFORMANCE-STANDARDS, CONTRIBUTING)? [Completeness, FR-003]
- [ ] CHK002 Does the spec say what happens to every landing page link that points at `#play` today ("Playground" nav, "Write one", "Write your own", copy-status hint, footer)? [Completeness, FR-002, FR-004]
- [ ] CHK003 Are the internal names that must not change listed explicitly? [Completeness, FR-006]
- [ ] CHK004 Does the spec name the tests that assert on the changed ids and text, and what a new test must check? [Completeness, FR-010]

## Clarity

- [ ] CHK005 Is "without scrolling" defined with concrete viewport sizes? [Clarity, Assumptions, SC-001]
- [ ] CHK006 Is the exact label text given for each changed link and button? [Clarity, FR-001 to FR-004]
- [ ] CHK007 Is the scope of the Dependabot rider stated as exact versions, alert numbers and files allowed to change? [Clarity, FR-011]

## Consistency

- [ ] CHK008 Do the user stories, functional requirements and clarifications use the same names ("app", "App", "Open the app", "Open in the app", "Try it") with no leftover "agreed name" placeholders? [Consistency]
- [ ] CHK009 Is the narrow-width behavior (nav hidden below 1000 px) consistent with FR-001's choice of the top bar's main button as the first-screen app link? [Consistency, Edge Cases, FR-001]
- [ ] CHK010 Is the treatment of historical records (`specs/`, `docs/superpowers/`) consistent between Edge Cases and Assumptions? [Consistency]

## Acceptance Criteria Quality

- [ ] CHK011 Can SC-002 ("no shipped page or current doc uses Playground for the app") be checked by a defined search, with the files in and out of scope named? [Measurability, SC-002]
- [ ] CHK012 Is the accessibility criterion tied to a named command and threshold? [Measurability, FR-008, SC-004]
- [ ] CHK013 Is "site/eventline.js unchanged" stated as a checkable comparison? [Measurability, SC-003]

## Scenario and Edge Case Coverage

- [ ] CHK014 Are all three share-link shapes (`/eventline/#play`, `/eventline/#play=...`, `/eventline/app/#play=...`) covered by acceptance scenarios? [Coverage, User Story 3, FR-005]
- [ ] CHK015 Is keyboard access to the new app link covered? [Coverage, User Story 1]

## Dependencies and Assumptions

- [ ] CHK016 Is the reason the css-what alerts stay open stated with the dependency chain, so a reader can verify it? [Assumption, FR-011]
