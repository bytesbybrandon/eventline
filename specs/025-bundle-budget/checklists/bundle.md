# Requirements Quality Checklist: Keep the browser bundle within its budget

**Purpose**: Check that the spec's requirements are complete, clear, consistent and measurable before planning.
**Created**: 2026-12-14
**Feature**: [spec.md](../spec.md)

## Completeness

- [ ] CHK001 Does the spec state where in the build terser runs and on what input (the whole bundled source after module wrapping)? [Completeness, FR-001]
- [ ] CHK002 Does the spec say what happens to `scripts/strip-comments.js` and its tests once terser removes comments and whitespace? [Completeness, Gap]
- [ ] CHK003 Are the terser options that matter for correctness (compress, mangle, keeping the banner) named, rather than left to defaults? [Completeness, FR-001, FR-006]
- [ ] CHK004 Does the spec say which site test assertions change (banner, quoted literals) and what each one checks afterwards? [Completeness, FR-006]
- [ ] CHK005 Are the docs that must change listed (PERFORMANCE-STANDARDS.md stack line, build sentence and measurements row; `docs/ARCHITECTURE.md` build sentence)? [Completeness, FR-009]

## Clarity

- [ ] CHK006 Is "at least 10 kB under budget" stated as an exact byte threshold (50,000 bytes gzip by `zlib.gzipSync`)? [Clarity, FR-004a]
- [ ] CHK007 Is "exact version" defined unambiguously (no `^` or `~` in `package.json`, lockfile updated)? [Clarity, FR-002]
- [ ] CHK008 Is it clear whether the 50,000-byte headroom target is a one-time acceptance criterion or a new enforced test threshold? [Clarity, FR-004, FR-004a]

## Consistency

- [ ] CHK009 Is FR-003 (every catalogue field kept) consistent with SC-004 and User Story 3? [Consistency]
- [ ] CHK010 Is FR-004 (budget and constitution unchanged) consistent with the PERFORMANCE-STANDARDS.md stack line that names one runtime dependency? [Consistency, FR-002]
- [ ] CHK011 Do the edge cases (re-quoted literals, dropped banner, mangled `ParseError`) each map to a requirement that covers them? [Consistency, Edge Cases]

## Measurability

- [ ] CHK012 Can FR-005 be verified objectively for every profile, not only the default one the site test uses today? [Measurability, FR-005]
- [ ] CHK013 Can FR-008 (deterministic build) be verified by a stated check, such as building twice and comparing bytes? [Measurability, FR-008]
- [ ] CHK014 Are the before and after sizes required in the PR defined as raw and gzip bytes from the same measurement? [Measurability, FR-010]

## Scope and dependencies

- [ ] CHK015 Does the spec keep `lib/` and the npm package unchanged, with terser required only from `scripts/`? [Scope, FR-002, FR-007]
- [ ] CHK016 Is the CI dependency stated: `npm ci` installs terser before `npm test`, and the change touches a path that runs the Pages build check? [Dependency, Assumptions]
