# Research: bundle budget

## R1: Where the growth comes from

- **Decision**: minify code, not trim the catalogue.
- **Rationale**: over the 19 merges that touched `lib/` from #81 to #122 the bundle grew about 18.3 kB gzip: about 2.7 kB catalogue and 15.6 kB code. A minifier shrinks code and so slows future growth; trimming the catalogue is a one-off 6.5 kB.

## R2: Which minifier

- **Decision**: terser 5.51.4, exact.
- **Rationale**: pure JavaScript with no install script, and 3.7 kB smaller output than esbuild's full minify on this bundle (49,139 against 52,886 bytes gzip at default options).
- **Alternatives**: esbuild (native binary, install script, larger output here, rejected); no dependency (rules out a minifier, rejected by the owner).

## R3: Options

- **Decision**: `compress: true`, `mangle: true`, `keep_classnames: true`, `format: { preamble: BANNER, quote_style: 3, comments: false }`.
- **Rationale**: at defaults terser drops the banner, re-quotes two literals the site test checks, and renames `ParseError` to `s`. `preamble` restores the banner, `quote_style: 3` keeps original quotes, `keep_classnames` keeps class names. `comments: false` makes "no source comment" explicit rather than relying on `lib/` having no `/*!` or `@license` comment (it has none today).
- **Cost**: 49,229 bytes gzip with these options against 49,195 at defaults.

## R4: Keep the comment stripper as a pre-pass?

- **Decision**: delete it.
- **Rationale**: with the R3 options, output with and without the pre-pass is byte-identical. The only thing the pre-pass still did was hide a `require('./...')` inside a comment from the bundler's rewrite; every rewritten `require` in `lib/` is a top-level `const` line, and a stray one in a future comment would only add bytes, which the budget test would show.

## R5: Measured sizes (FR-004b: whole file, `zlib.gzipSync` default level)

| Variant | Raw | Gzip |
|---|---|---|
| Before (`main`, comments and indentation stripped) | 214,015 | 59,405 |
| terser, FR-001 options, no pre-pass | 158,280 | 49,229 |

## R6: Missing terser

- **Decision**: stop at the top of `build-site.js` with a message naming terser and `npm ci`, before writing anything.
- **Rationale**: `npm test` reads the committed bundle, so a contributor without dev dependencies can still run the tests; only rebuilding the site needs terser. CI runs `npm ci`, which installs dev dependencies.
