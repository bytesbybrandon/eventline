# Review record: spec 010

The owner delegated approval of this spec to an independent reviewer (general-purpose agent), for at most three rounds.
Each round read the spec folder, the guardrails, the constitution, the repository checks, the Dyad workbench at `e073b39` and the spec 009 draft in `pl-226`.

| Round | Date | Verdict | Blocking | Minor | Outcome |
|---|---|---|---|---|---|
| 1 | 2026-12-23 | DEFECTS | 2 | 9 | all fixed in commit 491caf8 |
| 2 | 2026-12-23 | DEFECTS | 1 | 7 | all fixed in commit 633e78d |
| 3 | 2026-12-23 | DEFECTS | 2 | 4 | all fixed in the commit that adds this record; not reviewed again, because the three rounds are used up |

## Round 1

- Blocking: `node --test test/` runs no tests; the script stays `node --test`.
- Blocking: nothing checked deep links without a server fallback; the suite now uses a no-fallback server, and phase 6 requests every route from the assembled tree.
- Minor: `/docs` copy, share links from the base path, old-address timing, the storage wiring check, the ARCHITECTURE guardrail in the retirement, constitution timing, boundary detail, #234, and smaller gaps.

## Round 2

- Blocking: the not-found page could not be reached under the no-fallback server; tests now reach it from a listed route inside the app.
- Minor: Technical Context, Constitution Check timing, drawer widths, format 7 readers, one Playwright version, a duplicate line, ARCHITECTURE guardrail timing.

## Round 3

- Blocking: `error-screen.spec.ts` needs screens phase 1 does not have; its tests moved to phases 2 and 3.
- Blocking: plain root-relative `href` addresses in `ErrorBoundary.tsx`, `AppHeader.tsx` and `ArchReference.tsx` skip the base path; FR-009 now covers them with a lint rule.
- Minor: `design.ts` reads `doc.draft` in phase 3, the Google Fonts stylesheet and Archivo's `wdth` axis in the capture, pnpm in the image, reduced motion in `scripts/a11y.js`, checklist order.

## Status

No round returned PASS.
The round 3 fixes are small and each is named above, but they have not been verified by the reviewer.
The owner, or a fourth review round the owner allows, decides whether the spec is approved.
