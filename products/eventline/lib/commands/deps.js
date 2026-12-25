'use strict';

const Model = require('../model');
const { find } = require('../scopes');

const KIND = { view: 'read model', command: 'command', boundary: 'boundary', policy: 'policy' };

/* What does this thing read, and what reads it, and which context is it in? Works for an event, read model, command, boundary, named policy, or worker. */
module.exports = {
  /**
   * Prints what one entity reads and what reads it.
   *
   * # Performance & Risk Budget
   * - Tier: P1 (< 300 ms)
   * - Complexity: O(e + v + c·(f + β·m) + p·r) where c = commands, v = read models, f = from reads, β·m = emits, p·r = policy rules (derived by reading the code)
   * - Cyclomatic Complexity (CC): 26 measured; target <= 12, over budget
   * - Branch Coverage: 97.3% measured; target >= 80%
   * - CRAP Score: 26.0 measured; threshold <= 15, over budget
   * - Caching: none
   */
  run(model, opts, entity) {
    const Formatter = require('../output');
    const fmt = new Formatter(opts.format);
    const context = require('../summary').contextOf(model, entity); // #072: blank with no contexts
    const dependsOn = new Set();
    const dependedBy = new Set();
    const label = (kind, name) => `${kind}:${name}`;
    let kind = null;

    // A read model, command, boundary or named policy resolves as a flow step does (#51): Context.Name, or a bare name from the top level.
    const contexts = new Set(model.contexts.map((c) => c.name));
    const hit = (k) => find(model.scopes, contexts, [k], entity, null);
    const found = ['view', 'command', 'boundary', 'policy'].map((k) => [k, hit(k)]);
    const many = found.find(([, r]) => r.matches);
    if (many) {
      console.error(`error: ${entity} names ${many[1].matches.map((m) => `${KIND[many[0]]} ${m.box}`).join(', ')}; write it with its context`);
      process.exitCode = 1;
      return;
    }
    const lost = found.find(([, r]) => r.context);
    if (lost) {
      console.error(`error: ${entity} names context ${lost[1].context}, which the model does not have`);
      process.exitCode = 1;
      return;
    }
    const [viewHit, cmdHit, bndHit, polHit] = found.map(([, r]) => r.target);
    const box = (k, x) => Model.box(model, k, x);
    const cmdLabel = (c) => label('command', box('command', c));
    const viewRef = (f) => label('view', Model.refBox(f) || f.name);

    const ev = model.events.get(entity);
    if (ev) {
      kind = 'event';
      ev.emittedBy.forEach((x) => dependsOn.add(label(x.kind, x.name)));
      ev.consumedBy.forEach((x) => dependedBy.add(label(x.kind, x.name)));
    }
    if (viewHit) {
      kind = 'view';
      for (const v of viewHit.els) v.sources.forEach((s) => dependsOn.add(label('event', s.name)));
      for (const c of model.commands) if (c.from.some((f) => f.target === viewHit)) dependedBy.add(cmdLabel(c));
    }
    if (bndHit) {
      kind = 'boundary'; // the events its commands record, and those commands (#51)
      (Model.boundaryEvents(model).get(bndHit) || []).forEach((e) => dependsOn.add(label('event', e)));
      for (const c of model.commands) if (c.boundary && c.boundary.target === bndHit) dependedBy.add(cmdLabel(c));
    }
    for (const c of cmdHit ? cmdHit.els : []) {
      kind = 'command';
      c.on.forEach((f) => dependsOn.add(label('event', f.name)));
      c.from.forEach((f) => dependsOn.add(viewRef(f)));
      Model.recordings(c).forEach((b) => b.emits.forEach((e) => dependedBy.add(label('event', e.event))));
    }
    for (const p of model.policies) {
      for (const r of p.rules) {
        const named = !!polHit && polHit.els.includes(p);
        if (r.worker !== entity && !named) continue;
        kind = named ? 'policy' : 'worker';
        if (p.trigger.event) dependsOn.add(label('event', p.trigger.event));
        else if (p.trigger.schedule) dependsOn.add(label('schedule', p.trigger.schedule));
        p.from.forEach((f) => dependsOn.add(viewRef(f)));
        if (r.command) dependedBy.add(label('command', Model.refBox(r.command) || r.command.name));
        r.emits.forEach((e) => dependedBy.add(label('event', e.event)));
      }
    }

    console.log(fmt.formatObject('deps', {
      entity,
      kind: kind || 'unknown',
      context,
      dependsOn: [...dependsOn],
      dependedBy: [...dependedBy]
    }));
  }
};
