# Quickstart: always edge

Prerequisites: a checkout of the feature branch with `npm install` done.

1. Parse the issue's navigation model (in `test/always.test.js`) with `node bin/eventline-axi parse <file> -f json`.
   Expected: `navigateTo` has `always.emits` holding `navigation-attempted` and three branches.
2. Write `--[always]--> [a]` twice on one command and parse.
   Expected: a parse error on the second edge's line.
3. Put `--[always]--> [a]` in a policy and parse.
   Expected: a parse error saying `always` applies to commands.
4. Run `node bin/eventline-axi check <file>` on the navigation model and on a copy with `navigation-attempted` repeated in each recording branch.
   Expected: the same findings.
5. Open the navigation model in the playground.
   Expected: `always` is colored like `default`, and the board shows `navigation-attempted` once, marked `always`.
6. Run `npm test`, `node scripts/build-site.js`, and `node scripts/bench.js`.
   Expected: all tests pass and the loop column stays within the P0 budget.
