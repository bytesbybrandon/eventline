# Quickstart: Scope names to their context

Prerequisites: the branch checked out, `node_modules` linked as in the lane setup, working directory `products/eventline`.

1. Issue model: save the ShortUrls model from the issue as `shorturls.dsl`.
   - `node bin/eventline-axi diagram eventmodel shorturls.dsl -f mermaid`: two read model boxes labelled `Management.ShortUrls(userId)` and `Navigation.ShortUrls(key)`.
   - `node bin/eventline-axi deps shorturls.dsl Navigation.ShortUrls`: `dependedBy` holds `command:navigateTo` only.
   - `node bin/eventline-axi deps shorturls.dsl ShortUrls`: exits non-zero listing `Management.ShortUrls` and `Navigation.ShortUrls`.
2. Ambiguous reference: add a top-level command reading `from [ShortUrls]`; `validate` reports `ambiguous-name` at its line ([contracts/messages.md](./contracts/messages.md)).
3. Cross-context read: in Navigation read `from [Management.ShortUrls(userId)]`; `validate -p eventmodeling` reports `cross-context-read`; `validate` alone does not.
4. Repeat: write `readmodel ShortUrls` twice in Navigation; `parse` fails with the repeat error naming the first line; split across two files of a folder, the error names both files.
5. Flows: `node bin/eventline-axi validate test/fixtures/flows` still reports no flow finding.
6. JSON unchanged: `parse -f json` on every file in `examples/` matches main.
7. `npm test` from the root, `node scripts/build-site.js`, and the bundle sizes from `test/site.test.js`.
