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
