# Quickstart: block comments

Prerequisites: the branch checked out, `node_modules` present.

1. Write a model with a block comment of three lines above a command, one inside its `on [ ... ]` list, one wrapping a second command, and `paths: src/*.dsl` in a `system` block.
   Run `node bin/eventline-axi validate <file>` and `node bin/eventline-axi parse <file> -f json`.
   Expected: the wrapped command is absent, the `system` value keeps `src/*.dsl`, and every line number matches the file.
2. In a second file, open a block with `/*` and never close it, then run `validate` on that file.
   Expected: `Unclosed "/*"` naming the line where that block opened.
3. In a context, write `description: a /* note` and on the next line ` more */ b`, then a statement.
   Expected: `parse -f json` shows the description `a b`, and the statement parses with its own line.
4. Run `node scripts/build-site.js`, open `site/index.html` in a browser, and type a block comment of three lines in the playground.
   Expected: all three lines paint in the comment color; completion offers nothing inside the block; removing `*/` paints to the end of the text.
5. Run `npm test`.
6. Run `node scripts/bench.js` five times and compare the 50x parse and loop medians with the five before runs in the PR.
7. Read `docs-site/package.json` and CONTRIBUTING.md for the Node 22.23.4 minimum.
