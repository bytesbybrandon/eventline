# Quickstart: open rule catalogue with tiers and namespaces, and composable profiles

```js
const { parse, check, render } = require('eventline-axi');
const example = require('@productline/kernel/example');

const model = parse(text);
check(model, { profile: 'eventmodeling' });                       // as before
check(model, { profiles: ['eventline:eventmodeling'] });          // the same findings
check(model, { profiles: ['eventmodeling', 'example:strict'], extensions: [example] });
render(model, 'eventmodel', 'svg', 'light', { profiles: ['example:strict'], extensions: [example] }); // draws the to-do read model
```

```bash
eventline-axi validate shop.dsl --profile eventmodeling --profile example:strict --extension @productline/kernel/example
eventline-axi rules --extension @productline/kernel/example
eventline-axi diagram eventmodel shop.dsl --profile slicerm
```

```text
user -> place(id) @accept(rule="example.unowned-command", reason="owned by the platform team")
  --[default]--> [order-placed { id }]
```

Verify: `npm test` from the root; `node scripts/build-site.js` and `node scripts/build-rules-doc.js` in `products/eventline`; `node scripts/bench.js` before and after.
