# Quickstart: extension blocks

Run from `products/eventline` unless noted.

1. Write `shop.dsl`:

   ```text
   user -> postTweet(text)
     --[default]--> [tweet-posted { tweetId, text }]

   extension arch {
     // one deployable unit (see note 1) for the social features
     unit Social { services: TweetFeed, UserTimeline }
   }
   ```

2. `node bin/eventline-axi parse shop.dsl -f json`.
   Expected: `extensionBlocks` is `[{ "namespace": "arch", "text": "\n  // one deployable unit (see note 1) for the social features\n  unit Social { services: TweetFeed, UserTimeline }\n", "line": 4, "endLine": 7 }]`; the stray `)` does not end the block.
3. `node bin/eventline-axi validate shop.dsl`.
   Expected: a note `not checked: arch (1 block); load the arch extension to check them`, and exit 0.
4. In Node:

   ```js
   const { parse, check } = require('eventline-axi');
   const example = require('@productline/kernel/example');
   const model = parse('user -> postTweet(text)\n  --[default]--> [tweet-posted { text }]\n\nextension example {\n  note hello\n  owner postTweet team-a\n  own postTweet\n}');
   check(model, { extensions: [example] });
   require('./lib/rules/extensions').run(model, [example]).overlays.example;
   ```

   Expected: one error at line 7, `Expected "owner <element> <team>" or "note <text>"`; the overlay holds the statement `{ kind: 'note', text: 'hello' }` with source line 5 and `owner` on `command:postTweet` with source line 6.
5. Put the block inside `context Social { ... }`: parse error `An extension block goes at the top level, outside any context`.
6. For every file in `examples/`, `parse -f json` on this branch equals main's output.
7. `node scripts/build-rules-doc.js`, `node scripts/build-site.js`, then report the gzip size of `site/eventline.js`.
8. From the repository root: `npm test`.
9. `node scripts/bench.js` and compare with the table recorded in plan.md.
