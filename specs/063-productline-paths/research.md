# Research: productline paths

## R1: One value or two in pages.json

Decision: two values, `site` and `root`.
Rationale: the artifact is served at `site` while eventline's links use `root`; deriving one from the other in each script would hide the assumption that eventline sits one folder below the repository path.
Alternatives: derive `site` by dropping the last segment of `root` (rejected: two scripts would repeat the rule).

## R2: Where the products page lives

Decision: `pages/index.html` at the repository root, plain HTML and inline CSS, linking to `eventline/` relatively.
Rationale: it belongs to the repository, not to the eventline product, and a relative link needs no root path.

## R3: Full addresses

Decision: keep them literal and replace the text.
Rationale: `lib/rules/index.js` is bundled for the browser and cannot read `pages.json`; the static files (`robots.txt`, `sitemap.xml`, the landing head) have no build step.

## R4: Old links

Decision: nothing built here.
Rationale: the owner's bytesbybrandon.github.io fallback forwards /eventline/... to /productline/eventline/... (spec Clarifications).

## R5: Bare root path pattern

Decision: `/eventline/` not preceded by a word character, `.` or `-`, the same lookbehind `test/pages-root.test.js` uses.
Rationale: folder paths such as `products/eventline/` and full new addresses such as `github.io/productline/eventline/` pass, and `@productline/kernel` has no `/eventline/`.
