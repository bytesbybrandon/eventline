# Quickstart: namespaced annotations

Run from `products/eventline` unless noted.

1. Write `shop.dsl`:

   ```text
   user -> postTweet(text) @arch.op(rps=2000, // peak
     p99=100ms) @slcie("Posting")
     --[default]--> [tweet-posted { tweetId, text }]
   ```

2. `node bin/eventline-axi parse shop.dsl -f json`.
   Expected: `commands[0].namespaced` is `[{ "namespace": "arch", "name": "op", "raw": "rps=2000, // peak\n  p99=100ms", "line": 1 }]`, and `annotations` holds only `slcie`.
3. `node bin/eventline-axi validate shop.dsl`.
   Expected: a warning `@slcie is not an eventline annotation; did you mean @slice?`, a note `not checked: arch (1 annotation); load the arch extension to check them`, and exit 0.
4. In Node:

   ```js
   const { parse, check } = require('eventline-axi');
   const example = require('@productline/kernel/example');
   check(parse('user -> go() @example.ownr(team-a)\n  --[default]--> [x-done { id }]'), { extensions: [example] });
   ```

   Expected: an error `@example.ownr is not an annotation of example; did you mean @example.owner?`.
5. Write `on [x @arch.y]` in a command: parse error `@arch.y goes on the command, read model, policy or declaration, not on an event in a list`.
6. For every file in `examples/`, `parse -f json` on this branch equals main's output.
7. `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, then report the gzip size of `site/eventline.js`.
8. From the repository root: `npm test`.
9. `node scripts/bench.js` and compare with the table recorded in plan.md.
