# Research: Strip rule explanations from the site bundle

## R1: Where to strip

Decision: generate the browser catalogue in `scripts/build-site.js` and swap it in through the main bundle's externals map.
Rationale: `lib/` stays unchanged, the text stays authored in `lib/rules/catalogue.js`, and the build already swaps modules this way for the diagrams split (#196).
Alternatives considered: splitting the text into a `lib/rules/explanations.js` that the catalogue merges (changes `lib/` and makes authors edit two files); a regex over the bundled source (fragile against quoting and terser); stripping after minify (the strings would be split across expressions).

## R2: Is JSON a faithful copy of the kept catalogue

Decision: yes.
Rationale: every catalogue value is a string, a plain object or an array; `RULES` keys come from `R()` in a fixed order, which `JSON.stringify` and `Object.entries` keep; `BY_ID` is rebuilt from the same objects, so `BY_ID.get(id) === RULES[i]` holds as in `lib/`.
Alternatives considered: emitting `R()` calls (needs the factory and `RAISED` in the generated source for no gain).

## R3: Which strings prove the text is gone

Decision: the longest `why`, the longest `fix`, and both models of the longest `example`, chosen from `lib.RULES` when the test runs.
Rationale: long strings cannot appear elsewhere in the bundle by chance, and choosing at test time keeps the test right when the catalogue changes. A strip that missed `host.js`'s copies would leave `why` and `fix` in the source, which this catches.
Alternatives considered: every string (slow and noisy on short fix texts that could repeat as messages); a fixed list (goes stale).

## R4: Does any browser path need the text

Decision: no.
Rationale: nothing under `site/` reads `why`, `fix` or `example`; `check()` reads `severity`, `category`, `profile` through `BY_ID`, and profile resolution reads `id`, `namespace`, `tier`, `profile`, `severity`. The only reader that requires `why` and `fix`, the kernel's extension validation, is behind the throwing stub for `lib/rules/extensions.js` (#157).
Alternatives considered: none needed.
