# Requirements Checklist: The archline UI, built from the Dyad design

**Purpose**: Test the quality of the requirements in spec.md before implementation.
**Created**: 2026-12-23
**Feature**: [spec.md](../spec.md)

- [x] CHK001 Is every owner decision (1 to 9: stack, frozen Dyad target, reuse within guardrails, no Dyad engine, AGPL app and MIT engine, dependency on #226, browser engine allowed, go-live approved, #234 closed) stated and traced to a requirement? [Completeness, Spec §Owner decisions, §FR-001 to FR-004, §FR-023]
- [x] CHK002 Is the engine contract the UI needs listed by name, with where a missing item goes, given spec 009 was not yet written? [Completeness, Spec §Dependency on spec 009]
- [x] CHK003 Is the engine boundary checkable by a test that fails on a path or subpath import? [Measurability, Spec §FR-003, §SC-005]
- [x] CHK004 Does storage follow the guardrail (`webDocumentStore`) and name what stays plain `localStorage` and why? [Consistency, Spec §FR-007]
- [x] CHK005 Is the routing choice justified against the share fragment, GitHub Pages' single `404.html` and `scripts/a11y.js`? [Clarity, Spec §FR-010, Plan §Decisions]
- [x] CHK006 Are the Pages paths written only in `pages.json`, so `test/pages-root.test.js` keeps passing? [Consistency, Spec §FR-009]
- [x] CHK007 Does every Dyad end-to-end spec have an outcome and a phase? [Completeness, Plan §End-to-end parity table]
- [x] CHK008 Are the pixel checks reproducible: fixed viewports, one environment, same fonts, fixed clock, reduced motion, listed masks? [Measurability, Spec §FR-018, §SC-003]
- [x] CHK009 Is every file and rule that names `site/` (tests, measure, constitution, the ARCHITECTURE, FRONTEND and TEST-STRATEGY guardrails, READMEs) covered by the retirement, and are the AGENTS.md and RELEASE changes in the publishing phase? [Completeness, Spec §FR-019, §FR-021]
- [x] CHK010 Is publishing gated by the RELEASE guardrail's readiness, disclosure and go-live steps? [Consistency, Spec §FR-023]
- [x] CHK011 Are the license files and package fields shaped like eventline's? [Consistency, Spec §FR-002]
- [x] CHK012 Is each phase one pull request with its blocker, and are estimates given per phase with a main risk? [Completeness, Plan §Phases, §Estimate]
- [x] CHK013 Are out-of-scope items (FE-22, FE-28, a shared 404, engine changes) recorded? [Completeness, Spec §Out of scope]
- [x] CHK014 One sentence per line and no em dashes in every file of this folder. [Style, constitution]
- [x] CHK015 Is there a check, before go-live, that fails when a route copy is missing (no server fallback)? [Measurability, Spec §FR-010, §FR-019]
