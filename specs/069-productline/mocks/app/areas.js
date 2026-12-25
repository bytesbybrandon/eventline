// The contexts of a model, which are what a large one is split into: each is drawn by itself, and the overview lists them all.
import { OUTSIDE, esc } from '../shared.js';

const LARGE = 60; // with more names than this, a model opens on the overview

export const areaName = (area) => (area === OUTSIDE ? 'Outside any context' : area);
const areaOf = (x) => x.context || OUTSIDE;

/* The contexts in written order, and last what is in none of them. A model without contexts has no areas. */
export function areasOf({ model }) {
  const names = [...new Set(model.contexts.map((c) => c.name))];
  if (!names.length) return [];
  const loose = [...model.commands, ...model.views, ...model.policies].some((x) => !x.context);
  return loose ? [...names, OUTSIDE] : names;
}

/* What to open first: null is the overview, and '' is the whole model in one drawing. */
export const firstArea = (r) => (areasOf(r).length > 1 && r.els.size + r.events.size > LARGE ? null : '');

/* The area a name belongs to, or undefined for one that belongs to none, such as an actor. An event belongs where it is recorded. */
export function homeOf(r, name) {
  const el = r.els.get(name);
  if (el) return areaOf(el);
  const event = r.model.events.get(name);
  const by = event ? event.emittedBy[0] || event.consumedBy[0]
    : r.model.policies.find((p) => p.name === name || p.trigger.schedule === name || p.rules.some((rule) => rule.worker === name));
  return by && areaOf(by);
}

/* For each area, the areas whose events it uses (from) and the ones that use its events (to). */
export function tiesOf(r) {
  const ties = new Map(areasOf(r).map((area) => [area, { from: new Set(), to: new Set() }]));
  for (const event of r.model.events.values()) {
    for (const maker of new Set(event.emittedBy.map(areaOf))) {
      for (const user of new Set(event.consumedBy.map(areaOf))) {
        if (maker === user) continue;
        ties.get(user)?.from.add(maker);
        ties.get(maker)?.to.add(user);
      }
    }
  }
  return ties;
}

const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function mapHtml(r) {
  const ties = tiesOf(r);
  return `<div class="map">${areasOf(r).map((area) => {
    const own = (list) => list.filter((x) => areaOf(x) === area).length;
    const events = [...r.model.events.values()].filter((e) => e.emittedBy.some((by) => areaOf(by) === area)).length;
    const about = r.model.contexts.find((c) => c.name === area)?.description;
    const from = [...ties.get(area).from].map(areaName);
    return `<button type="button" class="card" data-area="${esc(area)}"><b>${esc(areaName(area))}</b>${about ? `<span>${esc(about)}</span>` : ''}
      <span>${count(own(r.model.commands), 'command')}, ${count(events, 'event')}, ${count(own(r.model.views), 'read model')}</span>
      ${from.length ? `<span>Uses events from ${esc(from.join(', '))}</span>` : ''}</button>`;
  }).join('')}</div>`;
}
