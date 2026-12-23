# Quickstart

1. `node --test test/dependencies.test.js` passes; on the commit before the move it fails naming both loops.
2. `node --test` passes; `git diff mvp -- test/golden/behavior.json` is empty.
