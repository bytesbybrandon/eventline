# Quickstart: kernel-package

Prerequisites: a copy of the branch whose `node_modules` resolves `@productline/kernel` to `packages/kernel` (an `npm ci` at the root does this).
Run from the repository root unless noted.

1. `npm test`.
   Expected: every workspace and root test passes, including `packages/kernel/test/*.test.js`.
2. `node --test packages/kernel/test/purity.test.js`.
   Expected: `index.js` and `example.js` load in a bare sandbox with no Node module and no `process`.
3. `node --test packages/kernel/test/registry.test.js`.
   Expected: the load order case and one case per load-time error in spec FR-012a, messages verbatim.
4. `node --test packages/kernel/test/ids.test.js`.
   Expected: keys, `#id` and name references, broken with and without a suggestion, ambiguous in one context, across contexts, outside a context, across kinds and with three matches.
5. `node --test packages/kernel/test/conformance.test.js`.
   Expected: the example passes; each broken copy in `test/fixtures/broken/` fails with its check named.
6. `node -p "require('@productline/kernel/example').namespace"` from `products/eventline`.
   Expected: `example`.
7. From `products/eventline`: `node --test test/stable-ids.test.js test/api.test.js`.
   Expected: both pass; `stable-ids.test.js` is unchanged from main.
8. From `products/eventline`: `node scripts/build-site.js`, then `git status site`.
   Expected: only `site/eventline.js` changes; its gzip size is at most 60,000 bytes (about 58,807); `grep -c 'require each other' site/eventline.js` prints 0.
9. From `products/eventline`: for each file in `examples/`, `node bin/eventline-axi parse <file> -f json` and `node bin/eventline-axi validate <file> --profile slicerm -f json`, compared with the same on main.
   Expected: identical.
10. From `products/eventline`: `node scripts/bench.js` before and after.
    Expected: no parse, check or board regression beyond noise.
11. Read `.github/workflows/publish.yml`.
    Expected: an `eventline-axi` tag stops when `npm view @productline/kernel@<dependency version>` finds nothing.
