# Quickstart: the project store

1. In a clone of the repository, run `npm install` at the root.
2. Run `npm test --workspace products/productline`.
   Expected: every test passes, including `paper.test.js` and `contract.test.js`.
3. Run `node --test --test-reporter=spec products/productline/test/paper.test.js`.
   Expected: one step per row of the spec's paper test, in order, each passing.
4. Run `npm run measure` in `products/productline`.
   Expected: no function over CC 12 or the P1 CRAP limit, with no allow list.
5. Run `npm test` at the root.
   Expected: all workspaces and root tests pass.
