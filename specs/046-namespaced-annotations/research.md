# Research: namespaced annotations

## R1: Where namespaced entries live during parsing

Decision: on a non-enumerable `namespaced` property of the object `parseAnnotations` returns, copied to the element by `nsOn`.
Rationale: every existing reader walks `Object.keys(annotations)`, tests `'x' in ann` or serialises `annotations`; a non-enumerable property is invisible to all three, the same way `raw` already is.
Alternatives: return `{ ann, namespaced }` from `parseAnnotations` (touches all 10 call sites); a reserved key in `annotations` (visible to every reader and in JSON).

## R2: The raw text

Decision: `sc.orig.slice(open + 1, close)` around `sc.balanced()`.
Rationale: `balanced()` already applies the bracket, string and comment rules and reports `Unclosed "("`; `sc.orig` is the text before block comments are masked, so `raw` keeps `//` and block comments and spacing.
Alternatives: a second raw scanner (#158 adds one for blocks; not needed for a value that `balanced()` already bounds).

## R3: Keeping the kernel out of the bundle

Decision: `check` requires `./extensions` inside the function, only when `extensions` is given; `build-site.js` substitutes a stub for that one file.
Rationale: the owner chose `check(model, { extensions })` (Q1); bundling the kernel's registry and carrier measured about 5,400 bytes gzip; a lazy require keeps `test/api.test.js`'s list of modules the pure entry loads to the two kernel subpaths.
Alternatives: a static require (loads the whole kernel with the pure entry); a Node-only entry (Q1 option B).

## R4: The nearest-match

Decision: move `distance` and `nearest` from the kernel's `lib/words.js` into `lib/nearest.js`, re-exported by `words.js`, published as `@productline/kernel/nearest` (Q4).
Rationale: one implementation, and the bundle takes only the two functions; `words.js` whole measured 637 bytes gzip on its own.
Measured on the prototype with an equivalent copy: the two rules with their nearest-match cost 398 bytes gzip in the bundle.

## R5: The host definition

Decision: FR-014a's minimal host, built from the catalogue.
Rationale: tried against the kernel: a bare `{ namespace, version }` host fails the example's `example:strict` profile (`includes eventline:eventmodeling, which is not loaded` and `sets eventline.many-events, which is not a rule`); host rules need `category`, `title`, `why` and `fix` as well as `id`, `tier` and `severity`; with every catalogue rule and the four profiles, `createRegistry([example], { host })` loads.

## R6: The element list

Decision: follow `lib/rules/ids.js`'s `KINDS` and identity keys, mapping its kind words to the kernel's kinds (`read model` to `view`).
Rationale: #154 already defines one element across blocks; `ids.createIndex` expects one entry per element, so per-block entries would make a command written by two actors ambiguous.

## R7: Bundle

Measured on a throwaway prototype (2026-12-16): 58,807 to 59,833 bytes gzip (+1,026: parser 256, known list 166, rules with nearest-match 398, catalogue entries 206).
The stub and the kernel subpath add a few dozen bytes more; the budget rises to 64,000 by owner decision.
