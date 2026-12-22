# Implementation Plan: Strip rule explanations from the site bundle to free budget room

**Branch**: `feat/lazy-rule-text-213` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

## Summary

`scripts/build-site.js` replaces `lib/rules/catalogue.js` in the main bundle only, through the externals map `bundle()` already has, with a module it generates from the real catalogue at build time: the same five exports, every rule without `why`, `fix` and `example`.
Nothing in `lib/` changes, so the Node library, `eventline-axi rules` and `docs/RULES.md` are untouched and no P0 function changes.
`site/eventline.js` goes from 62,087 to about 53,244 bytes gzip (prototype); the 62,500 budget stays.
`test/site.test.js` replaces its `RULES` equality with a comparison against `lib`'s `RULES` minus the three fields, checks no sampled rule text is in the bundle source, and widens the `check()` comparison to the seven examples in four profiles.

## Technical Context

**Language/Version**: JavaScript (CommonJS), Node 22; the browser for `site/*.js`.
**Primary Dependencies**: none new; terser (dev) as today.
**Storage**: none.
**Testing**: `npm test` from the root; `test/site.test.js` for the bundle (freshness, stripped fields, sampled text, module lists, budget).
**Target Platform**: the landing page and the modeling app; Node users of the npm package are unaffected.
**Project Type**: library plus CLI plus static site, in the npm workspace under `products/eventline/`.
**Performance Goals**: the main bundle at or under 62,500 bytes gzip with at least 8,000 bytes freed against `main` at merge time; the edit loop is unchanged.
**Constraints**: `lib/` unchanged; docs one sentence per line, no em dashes; no version bump; docs-steward maintain run after doc edits.
**Scale/Scope**: one function and one externals entry in the build script, tests, three docs, the regenerated bundle.

## Constitution Check

| Principle | Gate | Result |
|---|---|---|
| I. Pure Library Core | `lib/` unchanged; the generated module is pure data plus a `Map` | pass |
| II. The model is the only source of truth | no output changes; `check()` compared byte for byte with `lib/` | pass |
| III. One implementation | the browser catalogue is generated from `lib/rules/catalogue.js` at build time, never a second hand-kept copy | pass |
| IV. Performance | `site/eventline.js` stays under 62.5 kB, about 8.8 kB smaller; no P0 body changes, so no bench | pass |
| V. Generated docs | `docs/RULES.md` still generated from the full catalogue, unchanged | pass |
| VI. Verified changes | test-first; site rebuilt; both sizes in the PR | pass |

After design: unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/058-lazy-rule-text/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── browser.md
├── checklists/
│   └── requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
products/eventline/
├── scripts/build-site.js      browserCatalogue() and its externals entry; header comment
├── site/eventline.js          rebuilt
├── test/site.test.js          RULES comparison, sampled text, seven examples in four profiles, module list
├── PERFORMANCE-STANDARDS.md   budget prose and measurements table
└── docs/ARCHITECTURE.md       what site/eventline.js holds
.documentation/project.json    docs-steward refresh
```

**Structure Decision**: the strip lives in the site build, the one place that already swaps modules for the browser (#157, #196).

## Design

### The build (FR-001, FR-002, FR-005)

- `TEXT = ['why', 'fix', 'example']` and `browserCatalogue()` in `scripts/build-site.js`: requires the real catalogue, maps each rule to an object with the same keys in the same order minus `TEXT`, and returns CommonJS source that defines `RULES`, `CATEGORIES`, `PROFILES`, `PROFILE_DEFS` from JSON and builds `BY_ID` from `RULES`.
- `bundles()` adds `[lib('rules/catalogue.js'), browserCatalogue()]` to the main bundle's externals only; `diagrams` and `format` never reach the catalogue.
- JSON is safe here: catalogue values are strings, plain objects and arrays (research R2).

### Tests first (FR-003, FR-006 to FR-009)

- Freshness test: the `check()` loop runs over every `examples/*.dsl` (seven) and `core`, `workshop`, `eventmodeling`, `slicerm`; the parse and board comparisons and `site/examples/` checks keep the four playground examples they cover today.
- Line 50 becomes: `JSON.stringify(b.RULES)` equals `JSON.stringify` of `lib.RULES` with `TEXT` removed per rule, and no bundle rule has a `TEXT` key.
- New test: the bundle source contains none of a sample of rule text, taken from `lib.RULES` at test time: the longest `why`, the longest `fix`, and the `bad` and `good` of the longest `example` (research R3). They are written into the bundle verbatim when present, since `quote_style: 3` keeps strings as written.
- Module list: `lib/rules/catalogue.js` is in `b.main.external`.
- Budget: unchanged at 62,500.

### Docs (FR-010, FR-011)

- `scripts/build-site.js` header, `site/eventline.js` line: add "with the rule catalogue's text stripped (#213)".
- `PERFORMANCE-STANDARDS.md` lines 33 to 35: one sentence that the bundle carries the rules without `why`, `fix` and `example`, which only `docs/RULES.md` and the CLI show; the measurements table row gets the new size first, keeping the history.
- `docs/ARCHITECTURE.md`, the `site/eventline.js` paragraph: one sentence on the stripped catalogue.
- docs-steward maintain run, plan hash and exact edits to the team lead before applying; `root` back to `"."`.

### Bench

None: no file in `lib/` changes (FR-012).

### Demo

`scratchpad/demo-213/plan.json`: build the site, print both sizes, serve it, open the landing page, check the playground's findings list and that a finding's "why" link points at the rule's docs section, and show `window.eventline.RULES[0]` lacks `why`.

## Complexity Tracking

None: one generated module through the existing externals map.
