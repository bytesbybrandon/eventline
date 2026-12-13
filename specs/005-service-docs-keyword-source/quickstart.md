# Quickstart: validate the feature

Prerequisites: Node 22, `npm install` at the repository root.

1. `npm test`: all tests pass, including `test/keywords.test.js`.
2. Remove `service` from the `HEAD` pattern in `site/playground.js` and run `npm test`: the keyword test fails naming `service` and the playground highlighter; restore it.
3. Add a fake statement word to `FORMS` in `lib/parser.js` and run `npm test`: the keyword test fails naming the word; restore it.
4. `node scripts/build-site.js`, open `site/app/index.html`, type `serv`: the `service` snippet is offered.
5. Copy each `service` example from `docs/ACTORS.md` into the playground: each parses, and a command issued by the service raises no unknown-actor finding.
6. `node scripts/bench.js` before and after: no meaningful change.

Expected outcomes are those in [spec.md](spec.md) success criteria SC-001 to SC-005.
