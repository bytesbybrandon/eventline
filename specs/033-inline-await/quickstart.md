# Quickstart: inline-await

1. Validate the User Story 1 model of [spec.md](./spec.md): `Matches(swiperId)` declared `@update(inline)` with `@awaits(swipeRight)`.
   Expected: one `inline-await` warning on the read model's line, with the message in FR-002.
2. Add `likeProfile` with `@position` recording `pair-matched`, and await both.
   Expected: one `inline-await` warning naming `@awaits(swipeRight, likeProfile)`.
3. Await a name that is no command.
   Expected: `inline-await` first, then `unknown-await`, for that read model.
4. Change the read model to `@update(async)`, drop `@update`, or drop `@awaits`.
   Expected: no `inline-await`.
5. Validate every file in `examples/` and the docs code blocks that are not `// fragment` or `// counterexample`.
   Expected: no `inline-await`.
6. Run `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, `npm test` and `node scripts/bench.js`, and measure the gzip size of `site/eventline.js`.
