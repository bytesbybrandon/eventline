# Research: eventline CRAP limits in CI

## R1: Tier mode, not one number

Decision: `--max-crap tier` holds each function to `LIMITS[tier].crap`, the table already in `measure.js`.
Rationale: the standard sets a limit per tier; a flat 10 would fail `main` in `scripts/bundle-sizes.js` (12.4), `run` in `lib/commands/parse.js` (12.1) and `formatAll` (10.1), which meet their own limits, and a flat 25 would miss 49 P0 offenders.
Alternatives considered: one flag per tier (`--max-crap-p0` and so on), rejected because the limits already live in `LIMITS`.

## R2: Comparing at one decimal in tier mode

Decision: tier mode compares the rounded `crap` field with the limit; numeric mode keeps the exact `score` against the limit.
Recorded values are compared with the rounded `crap` in both modes.
The table's "over" rows agree with the gate without a change: the table's "over" rows need no change, because a function at or under its tier's CC and coverage targets cannot pass its CRAP limit (P0: 8² × 0.1³ + 8 = 8.06; P1: 12² × 0.2³ + 12 = 13.15; P2: 15² × 0.3³ + 15 = 21.1), so every row over its CRAP limit is already over on CC or coverage, at any rounding.
Rationale: allow values are recorded at one decimal as the table prints them, so both sides of every comparison are the same number a reader sees.
At one decimal, 51 functions are over; exactly, 53 are, the two extra being `lay #2` in `lib/diagram/geometry.js` and `linkMap` in `lib/diagram/links.js`, both 10.03.
Numeric mode stays exact so archline and the root keep their behavior and their existing test.

## R3: Recorded values on allow entries

Decision: an entry is `{ "crap": N, "why": "specs/067 batch Bn (file)" }`; above `N` the function fails, below `N` while still over its limit a note asks to lower the entry, and under its limit a note asks to remove it.
The whole list is validated when the package is read: `allow` must be a plain object, each entry a non-null, non-array object with a finite `crap` and a non-empty string `why`.
Rationale: the spec requires a worse offender to fail, which a plain list of names cannot express; the notes keep the list tight as batches land.
No package has an allow list today, and the owner wants no backward compatibility, so the plain-text form is dropped and any other form is an error.

## R4: Stable names

Decision: in the ESLint rule `measure.js` already writes, an anonymous function takes the name of its nearest named enclosing function, `(anonymous in parseSteps)`, and keeps `(anonymous, line N)` only when there is none.
After the messages of a file are joined, any name that occurs more than once, anonymous names included, gets ` #n` on every occurrence in source order; the enclosing name used is the raw name, without its ordinal.
Rationale: three of today's offenders are anonymous and keyed by line, so any edit above them by a parallel lane would fail CI; three files hold two functions with one name (`check` in `lib/rules/profile.js`, `lay` in `lib/diagram/geometry.js`, `at` in `lib/scopes.js`).
A new function with a repeated name, added before an allowed sibling, shifts the ordinals and fails the check on the shifted entry; that is accepted, because it stops the pull request for a review of the allow list.
Today's keys from a run of the new naming: `check #1` and `(anonymous in dependencyCycles) #2` in `lib/rules/profile.js`, `(anonymous in parseSteps) #2` in `lib/parser.js`, `lay #1` in `lib/diagram/geometry.js`, `at #2` in `lib/scopes.js`.
No archline or root test pins an anonymous name.

## R5: Pinning Node

Decision: the build job's `node-version` becomes `22.24.0`, the version CI resolves for `22` today, so no step moves to an older Node.
Rationale: V8 block coverage can change between Node releases, which would move recorded values; CI is the authority, so it must not drift unannounced.
The pin applies to the whole build job, archline's and the root's measure steps included; moving it later is a one-line change that re-records the allow values.
The local measurement ran on 22.23.3, so the gate pull request records the allow values from its first CI run wherever they differ.
archline's highest score (29.4 against its 30) is checked in that run, since it is the closest to failing under a new Node.

## R6: The CI step and its cost

Decision: the step `No function in lib/ above CC 30` is replaced by `npm run measure` in `products/eventline`, which checks CC 30 and the tier CRAP limits over `lib` and `scripts`.
Rationale: one ESLint run and one test run give both checks; `scripts/` reaches CC 10 at most today, so widening the CC check adds no failure.
Cost: eventline's tests run three times per build (the root `npm test`, the root measure step and this step); the new step takes about 15 seconds.

## R7: Render text goldens before the renderer batches

Decision: batch B0 pins the SVG, Mermaid and DOT text of every example before B5, B6 and B8 change renderer code.
Rationale: the guarantee fixtures pin diagram structure (nodes, lanes, positions) but not the text the renderers emit, so byte-identical output could not be shown otherwise.

## R8: Documentation

Decision: `PERFORMANCE-STANDARDS.md` changes in three places: the `npm run measure` row of "How each budget is measured" (the tier mode and allow entries), the CI paragraph under "Change risk (CRAP)", and the per-function status row with today's numbers.
The header comment of `measure.js` gains the new flag and entry form.
These go through docs-steward in maintain mode, whose plan the owner approves.
