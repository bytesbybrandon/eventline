# Quickstart: validate the feature

Prerequisites: Node 22, `npm install`.

1. `npm test`: all tests pass, including `test/keywords.test.js` and `test/docs-examples.test.js`.
2. Change the `service` shape in `HEAD` in `site/playground.js` and run `npm test`: the keyword test fails naming `service` and the playground highlighter; restore it.
3. Add a fake statement word to `FORMS` in `lib/parser.js` and run `npm test`: the keyword test fails naming the word; restore it.
4. Remove the `// fragment` marker from one docs example that is a fragment and run `npm test`: the docs test fails naming the file and line; restore it.
5. `node scripts/build-site.js`, open `site/app/index.html`, type `serv` and `cro`: `service` and `cron` are offered.
6. Paste `actor User` then `User -> go()` and `--[default]--> [x-done { id }]` into the playground: it parses with no errors.
7. `node scripts/bench.js` before and after: no meaningful change.

Expected outcomes are spec success criteria SC-001 to SC-005.
