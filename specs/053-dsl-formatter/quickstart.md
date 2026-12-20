# Quickstart: a formatter for .dsl models

From `products/eventline`:

1. Write a messy model to `messy.dsl`: a context with a tab-indented attribute, a flush-left `--[default]-->` line, trailing spaces, three blank lines in a row, a `//` comment on its own line, a scenario whose prose holds `Given a (draft`, and `@note(hello   \n  world)`.
2. `node bin/eventline-axi format messy.dsl`.
   Expected: two-space indentation, the branch line one level under its command, one blank line, the comment at the level of the next code line, the scenario body and the `@note` lines after `(` unchanged; exit 0.
3. `node bin/eventline-axi format messy.dsl --check`; expected: `messy.dsl` on stdout, exit 1.
4. `node bin/eventline-axi format messy.dsl --write`, then `--check` again; expected: `messy.dsl` printed once, then nothing and exit 0.
5. Break the model (`user -> go(`) and run `format messy.dsl --write`; expected: the parse error with file and line on stderr, exit 1, file unchanged.
6. Make a folder with two `.dsl` files that form one model, one of them messy, and run `node bin/eventline-axi format <folder>`; expected: two sections, each `// <name>.dsl` then that file formatted, with one blank line between. (`examples/` is not one model: its files each declare a system, so `format examples` reports that error and writes nothing.)
7. `node scripts/build-site.js`, then open `site/app/` and press Format on a messy model; expected: the text reformats, and one undo brings it back.
8. `node scripts/bench.js`; expected: a format column under 300 ms at 50x.
9. `npm test` from the root.
