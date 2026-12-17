# Research: kernel-package

## R1: How the bundler reaches the kernel

- Decision: `bundle()` in `products/eventline/scripts/build-site.js` also rewrites `require('@productline/kernel...')`, resolving it with `require.resolve(spec, { paths: [dirname(from)] })` and `fs.realpathSync`, then visits the file like a relative one.
- Rationale: Node's resolution follows the kernel's `exports` map and the workspace link in `node_modules`, so the bundler reads exactly the file Node would load and needs no copy of the map.
  Resolving to the real path keeps one module id per file.
- Alternatives considered: reading `packages/kernel/package.json` and mapping subpaths by hand (a second implementation of `exports`); a relative path from `lib/` to `packages/kernel` (breaks in the published package, whose `files` are `bin`, `lib`, `examples`).

## R2: Only the id form in the bundle

- Decision: `lib/id-form.js` exports `{ ID, isId }` and requires nothing; `index.js` re-exports it through `lib/ids.js`.
- Rationale: the bundler has no tree shaking, so the parser must require a module that pulls in nothing else; measured +34 bytes gzip on a prototype (spec FR-018).
- Alternatives considered: requiring `@productline/kernel` from the parser (pulls in the registry, about 3 to 5 kB gzip, over the headroom).

## R3: Version ranges

- Decision: `parseVersion` reads `major.minor.patch[-pre]`; `parseRange` turns `x.y.z`, `^x`, `^x.y`, `^x.y.z`, `~x`, `~x.y`, `~x.y.z` into a lower bound, an exclusive upper bound and the lower bound's pre-release; `satisfies` compares with semver precedence, accepting a pre-release version only when its `major.minor.patch` equals the lower bound's and the range has a pre-release.
  `^0.y` caps at `0.(y+1).0`, `^0.0.z` at `0.0.(z+1)`, `^0` at `1.0.0`.
- Rationale: npm's meaning (spec FR-008) in about 40 lines, with no dependency.
- Alternatives considered: the `semver` package (the kernel takes no dependencies); also accepting `>=`, `x` and `||` (not asked for).

## R4: Load order and cycles

- Decision: repeated passes over the given list, each taking the first extension whose required namespaces are all the host's or already placed; leftovers are in or behind a cycle.
  Cycles are found by walking `requires` from each leftover in given order, reported once each, starting from the member listed first.
- Rationale: stable order with ties in given order, and n is a handful, so O(n^2) is fine and the code stays obvious.
- Alternatives considered: Kahn's algorithm with a queue (same result, more code for no gain at this size).

## R5: Read-only model and overlays

- Decision: `readonly(value)` returns a Proxy whose `set`, `defineProperty` and `deleteProperty` traps throw and whose `get` wraps object values, cached in a WeakMap.
- Rationale: freezing the host's model would freeze eventline's own object for good; a Proxy costs nothing until a property is read and works in the browser and in `vm`.
- Alternatives considered: deep freeze (mutates the host's object); `structuredClone` then freeze (copies the whole model per call, and `structuredClone` is not in a bare `vm` context).

## R6: Messages and suggestions

- Decision: every kernel message is built in `lib/diagnostics.js` from helpers in `lib/words.js`: kind words and plurals, `a`/`an`, count words up to ten, `a, b and c`, and a Levenshtein distance capped at 2 with ties to the first written.
- Rationale: one place for the wording the spec fixes verbatim.

## R7: Conformance purity and isolation

- Decision: `conformance.js` loads the kernel's `index.js` and the extension's file into one fresh `vm` context with a `require` shim that resolves relative files and `@productline/kernel` (and its subpaths except `conformance`) inside the sandbox and throws `<file> requires <spec>; an extension must stay pure` for anything else.
  Every check then runs on that sandboxed copy, so `process`, `fetch` and timers are undefined in parsers and rules too.
  Isolation wraps each view's `overlay(ns)` to record denied reads, so a rule that catches the error still fails the check.
  All deep-equal comparisons are between two sandbox results, so realm differences in prototypes never matter.
- Rationale: matches the owner's answer to Q2 and the existing `test/purity.test.js` technique.
- Alternatives considered: stubbing `fs` and `net` in the outer realm (misses globals and other modules, rejected in Q2).

## R8: Publish guard

- Decision: in `publish.yml`, after the tag check, when `PKG` is `eventline-axi`, read `npm pkg get dependencies.@productline/kernel --workspace eventline-axi` and run `npm view @productline/kernel@<version> version`; fail with `eventline-axi needs @productline/kernel@<version>, which is not on npm; publish the kernel first` when it prints nothing.
- Rationale: spec FR-019; a missing version would make every install of the release fail.
- Alternatives considered: documenting the order only (a forgotten step ships a broken package).

## R9: The lockfile without npm install

- Decision: add `"@productline/kernel": "0.0.0"` to `products/eventline`'s entry in `package-lock.json` by hand (the `packages/kernel` and `node_modules/@productline/kernel` link entries already exist from the workspace setup), then check in CI that `npm ci` accepts it.
  Locally, the copy's `node_modules` is a folder of links to the shared install plus `@productline/kernel` pointing at the copy's `packages/kernel` (approved by the team lead; never committed).
- Rationale: the lane may not run npm install; `npm ci` in CI fails loudly if the lockfile and manifest disagree.
- Alternatives considered: asking for an npm install (not needed if the hand edit matches what npm writes).

## R10: publishConfig and private

- Decision: the kernel's `package.json` gains `"publishConfig": { "access": "public" }` now; `private: true` stays until the 1.23 release PR (spec FR-019, FR-020).
- Rationale: a scoped package publishes as restricted by default, which fails for a free org; setting it now means the release PR changes only `private` and `version`.
