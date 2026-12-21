# Quickstart: remove slo, region, @slo, @ops and @cost

From `products/eventline`:

```bash
# split-guard fires with no system block
cat > /tmp/split.dsl <<'DSL'
actor user
boundary Username(username) @split(accept)
user -> claimUsername(username) in Username(username)
  on [username-claimed(username) as claimed]
  --[count(claimed) > 0]--> reject TAKEN
  --[default]--> [username-claimed { username }]
DSL
node bin/eventline-axi check /tmp/split.dsl   # one split-guard warning, no region count, no @cost

# the deployment diagram is not a kind
node bin/eventline-axi render examples/billing.dsl deployment   # fails as an unknown kind

# every example parses
for f in examples/*.dsl; do node bin/eventline-axi validate "$f" > /dev/null || echo "FAIL $f"; done

npm test --workspace products/eventline
node scripts/build-site.js
node scripts/bench.js
```
