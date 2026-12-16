# Quickstart: the split choice

1. Write `regions.dsl`: a system block with `region: eu, us`, `actor user`, `event username-claimed { username, userId }`, `boundary Username(username) @split(accept)`, and the `claimUsername` command of `examples/username.dsl`.
2. Run `node bin/eventline-axi validate regions.dsl`.
   Expected: one `split-guard` warn on `claimUsername` naming `TAKEN`, `count(username-claimed) > 0` and `username-claimed`.
3. Change the boundary to `@split(refuse)` and validate again.
   Expected: no `split-guard` finding.
4. Run `node bin/eventline-axi boundaries regions.dsl`.
   Expected: columns `name,params,shardKey,split,annotations` with `refuse` in `split`.
5. Run `node bin/eventline-axi diagram deployment regions.dsl -o d.svg`.
   Expected: the shard caption `in 2 regions · refuses writes when cut off`.
6. Run `node bin/eventline-axi parse -f json regions.dsl`.
   Expected: the boundary has `"split": "refuse"` and no `split` in `annotations`.
7. Add `in Username(username)` and `@split(accept)` on the same command line and parse.
   Expected: the FR-004 parse error.
8. Run `npm test`, `node scripts/build-rules-doc.js`, `node scripts/build-site.js` and `node scripts/bench.js`.
