# Quickstart: remove the physical design

```bash
cd products/eventline
node -e "const {ANNOTATIONS,KINDS}=require('./lib');console.log(ANNOTATIONS.filter(a=>/cache|leader|partition|replication/.test(a)),KINDS)"
# [] [ 'eventmodel', 'context', 'deployment', 'contextmap', 'flow' ]
node bin/eventline-axi boundaries examples/billing.dsl      # no shardKey column
node bin/eventline-axi diagrams -o /tmp/d examples/billing.dsl && ls /tmp/d   # no containers.* or dataflow.*
node scripts/build-site.js && cd ../.. && npm test
```

Open the playground on a locally served build: the tabs are Event model, Context, Deployment, Context map and Flows.
