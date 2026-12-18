# Quickstart: rule sets as extensions, and deprecation notes

Prerequisites: the branch checked out; `node_modules` links the shared install and `@productline/kernel` to `packages/kernel`.

## Tests

- From the root: `npm test`; it passes, and no guarantee golden changes (`git status` clean under `products/eventline/test/fixtures/guarantee/`).
- From `products/eventline`: `node --test test/rulesets.test.js` covers conformance, both paths, the run counts and `deprecated-construct`.
- From `packages/kernel`: `node --test test/rules.test.js test/readonly.test.js test/conformance.test.js` covers the skip, `profile-outside` and cross-realm maps.

## Findings as on 1.23

- `eventline-axi validate examples/billing.dsl --profile slicerm --format json` prints the same JSON as eventline-axi 1.23.0.
- `eventline-axi validate examples/rate-limiter.dsl --profile eventmodeling` reports no `deprecated-construct`, although the model uses `region`.

## A second eventline extension

- A module exporting `{ namespace: 'eventline', version: '1.0.0' }` passed with `--extension` makes `validate` print `error: Namespace eventline is defined twice` and exit 1.

## Bundle and bench

- `node scripts/build-site.js` builds the bundle; the gzip size of `site/eventline.js` is at most 64,000 bytes (expected about 62,520).
- `node scripts/bench.js` on main and the branch, alternated.

See [contracts/kernel-runrules.md](./contracts/kernel-runrules.md) and [contracts/deprecated-construct.md](./contracts/deprecated-construct.md).
