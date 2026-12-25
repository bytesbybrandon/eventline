'use strict';

/* The probe behind spec 072's Evidence section: the reference mock's narrowing (filter one context, finalize again) on eventline's board.
   Run from the repository root: node specs/072-eventline-context-view/research/narrow-probe.js */
const path = require('path');
const lib = require(path.resolve('products/eventline/lib'));

const SMALL = `boundary Invoice(invoiceId)
context Management {
  readmodel ShortUrls(slug) = [url-created*(slug)] => { slug, target }
  admin -> createUrl(slug) in Invoice(slug)
    --[default]--> [url-created { slug }]
}
context Navigation {
  readmodel Visits(slug) = [url-created*(slug)] => { slug }
  user -> audit(slug) in Invoice(slug) from [Management.ShortUrls(slug)]
    --[default]--> [url-audited { slug }]
}
context Management {
  role: core
}`;

// The mock's narrow(), as written in its shared.js.
function narrow(model, area) {
  const here = (x) => x.context === area;
  for (const key of ['boundaries', 'views', 'commands', 'policies', 'declarations', 'workers']) model[key] = model[key].filter(here);
  const acting = new Set(model.commands.map((c) => c.actor && c.actor.toLowerCase()));
  model.actors = model.actors.filter((a) => acting.has(a.name.toLowerCase()));
  model.contexts = model.contexts.filter((c) => c.name === area);
  model.flows = [];
  model.finalize();
  return model;
}

const findings = (m) => [...new Set(lib.check(m).map((f) => f.rule || f.id))].sort().join(', ');
const labels = (svg) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((x) => x[1]).filter((t) => /not declared|assumed|from /.test(t));

const whole = lib.parse(SMALL);
const narrowed = narrow(lib.parse(SMALL), 'Navigation');
console.log('findings, whole model:   ', findings(whole));
console.log('findings, narrowed model:', findings(narrowed));
console.log('narrowed board labels:   ', labels(lib.render(narrowed, 'eventmodel')).join(' | '));

// A model drawn once and then narrowed in place returns its cached whole board.
const drawn = lib.parse(SMALL);
const before = lib.render(drawn, 'eventmodel');
narrow(drawn, 'Navigation');
console.log('cached board returned after narrowing in place:', lib.render(drawn, 'eventmodel') === before);

// A context written in two blocks draws two nodes on the context map.
const map = lib.render(lib.parse(SMALL), 'contextmap', 'mermaid');
console.log('Management nodes on the context map:', (map.match(/\["Management/g) || []).length);

// The large model: whole board, the mock's narrowing, and an approximation of the plan's selection
// (a view of the model whose statement arrays are filtered, with events, scopes and indexes left as the whole model's).
const { largeText } = require(path.resolve('products/eventline/test/fixtures/large-model'));
const TEXT = largeText();
const width = (svg) => Number((svg.match(/width="(\d+)/) || [])[1]);
const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const time = (make) => {
  make(); // warm-up
  const runs = [];
  let svg;
  for (let i = 0; i < 9; i++) { const m = make.prepare(); const t = process.hrtime.bigint(); svg = lib.render(m, 'eventmodel'); runs.push(Number(process.hrtime.bigint() - t) / 1e6); }
  return { ms: median(runs).toFixed(1), width: width(svg), assumed: (svg.match(/assumed/g) || []).length, notDeclared: (svg.match(/not declared|not modeled/g) || []).length };
};
const job = (prepare) => Object.assign(() => lib.render(prepare(), 'eventmodel'), { prepare });
const select = (area) => () => {
  const m = lib.parse(TEXT);
  const here = (x) => x.context === area;
  const part = Object.create(Object.getPrototypeOf(m));
  return Object.assign(part, m, { commands: m.commands.filter(here), views: m.views.filter(here), policies: m.policies.filter(here), workers: m.workers.filter(here) });
};
console.log('large model bytes:', TEXT.length);
console.log('whole board:', JSON.stringify(time(job(() => lib.parse(TEXT)))));
for (const area of ['Stock', 'Messages', 'Customers']) {
  console.log(`${area}, mock narrowing:`, JSON.stringify(time(job(() => narrow(lib.parse(TEXT), area)))));
  console.log(`${area}, selection approximation:`, JSON.stringify(time(job(select(area)))));
}
