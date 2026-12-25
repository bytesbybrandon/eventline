# Quickstart: eventline CRAP limits in CI

Prerequisites: Node 22.23.3 and `npm ci` at the repository root.

1. Run `npm run measure` in `products/eventline`.
   Expected: the table, 51 `allowed: specs/067 batch ...` notes, no errors, exit 0.
2. Add to the end of `products/eventline/lib/format.js` a function with eleven `if` statements and no test, and run step 1 again.
   Expected: exit 1 with `lib/format.js:<line> <name> has CRAP <x>, over the P0 limit 10`.
   Revert it.
3. Change the `crap` of `lib/rules/profile.js unsourcedEventFields` in `products/eventline/package.json` to `20`, and run step 1 again.
   Expected: exit 1 with `has CRAP 28.3, over its recorded 20`.
   Revert it.
4. Insert a blank line at the top of `products/eventline/lib/rules/core.js`, and run step 1 again.
   Expected: exit 0; `(anonymous in branchOrderIssues)` is still allowed.
   Revert it.
5. Run `npm run measure` in `products/archline` and at the root.
   Expected: exit 0 in both, with tables that differ from main only in anonymous and same-named function names.
