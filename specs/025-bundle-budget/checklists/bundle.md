# Requirements Quality Checklist: Keep the browser bundle within its budget

**Purpose**: Check that the spec's requirements are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [x] CHK001 Does the spec state where in the build terser runs and on what input (the whole bundled source after module wrapping)? [Completeness, FR-001]
- [ ] CHK002 Does the spec say what happens to `scripts/strip-comments.js` and its tests once terser removes comments and whitespace? [Completeness, Gap] (Reviewer: Nothing says whether `scripts/strip-comments.js` stays as a pre-pass or goes, yet `test/strip-comments.test.js`, the line-oracle test in `test/site.test.js` and the build sentences in PERFORMANCE-STANDARDS.md and `docs/ARCHITECTURE.md` all depend on it (Requirements, Gap).)
- [ ] CHK003 Are the terser options that matter for correctness (compress, mangle, keeping the banner) named, rather than left to defaults? [Completeness, FR-001, FR-006] (Reviewer: FR-001 names compress and mangle but not how the banner is kept (for example `format.preamble`) or the quote style, and the Edge Cases name the problems without fixing the options (FR-001, FR-006).)
- [ ] CHK004 Does the spec say which site test assertions change (banner, quoted literals) and what each one checks afterwards? [Completeness, FR-006] (Reviewer: FR-006 says the checks are adjusted for quoting but not what the banner and the two quoted-literal assertions check afterwards, and it leaves open keeping original quotes instead (FR-006).)
- [ ] CHK005 Are the docs that must change listed (PERFORMANCE-STANDARDS.md stack line, build sentence and measurements row; `docs/ARCHITECTURE.md` build sentence)? [Completeness, FR-009] (Reviewer: FR-009 names the two files but not the sentences to change: PERFORMANCE-STANDARDS.md line 94 and `docs/ARCHITECTURE.md` line 102 name `scripts/strip-comments.js`, and the existing measurements row is not called out (FR-009).)

## Clarity

- [ ] CHK006 Is "at least 10 kB under budget" stated as an exact byte threshold (50,000 bytes gzip by `zlib.gzipSync`)? [Clarity, FR-004a] (Reviewer: FR-004a gives 50,000 bytes but no measuring method, and User Story 1's Independent Test reads the size from `node scripts/bench.js`, which rounds to 0.1 kB; only the Measurements section names `zlib.gzipSync` (FR-004a, User Story 1).)
- [ ] CHK007 Is "exact version" defined unambiguously (no `^` or `~` in `package.json`, lockfile updated)? [Clarity, FR-002] (Reviewer: FR-002 says no range but does not require the lockfile entry, so terser's own dependencies are not covered by the pin (FR-002, FR-008).)
- [x] CHK008 Is it clear whether the 50,000-byte headroom target is a one-time acceptance criterion or a new enforced test threshold? [Clarity, FR-004, FR-004a]

## Consistency

- [x] CHK009 Is FR-003 (every catalogue field kept) consistent with SC-004 and User Story 3? [Consistency]
- [x] CHK010 Is FR-004 (budget and constitution unchanged) consistent with the PERFORMANCE-STANDARDS.md stack line that names one runtime dependency? [Consistency, FR-002]
- [ ] CHK011 Do the edge cases (re-quoted literals, dropped banner, mangled `ParseError`) each map to a requirement that covers them? [Consistency, Edge Cases] (Reviewer: The re-quoted literals and the banner map to FR-006, but no requirement covers the mangled `ParseError`, which `window.eventline` exports (Edge Cases).)

## Measurability

- [ ] CHK012 Can FR-005 be verified objectively for every profile, not only the default one the site test uses today? [Measurability, FR-005] (Reviewer: FR-005 says every profile but does not name them (core, eventmodeling, slicerm) or require the site test, which checks only the default profile today, to cover them (FR-005, User Story 1 scenario 2).)
- [x] CHK013 Can FR-008 (deterministic build) be verified by a stated check, such as building twice and comparing bytes? [Measurability, FR-008]
- [ ] CHK014 Are the before and after sizes required in the PR defined as raw and gzip bytes from the same measurement? [Measurability, FR-010] (Reviewer: FR-010 asks for raw and gzip sizes but does not say to measure them the same way (`zlib.gzipSync` of the whole bundle) for before and after (FR-010, Measurements).)

## Scope and dependencies

- [x] CHK015 Does the spec keep `lib/` and the npm package unchanged, with terser required only from `scripts/`? [Scope, FR-002, FR-007]
- [x] CHK016 Is the CI dependency stated: `npm ci` installs terser before `npm test`, and the change touches a path that runs the Pages build check? [Dependency, Assumptions]
