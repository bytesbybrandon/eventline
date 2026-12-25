// Where every block of a model goes, so that one arrangement gives all three drawings.
// Three rules keep the drawings readable:
//   Front: blocks on one tier never share an x, so the model reads from left to right.
//   Side: blocks on one tier never share a slot (z), so nothing hides behind its neighbor.
//   Above: each screen has its own run of slots, and parts that share a slot are a step apart, so no two overlap.
import { TIER, W } from '../room.js';

const STEP = 300; // between neighbors on a tier
const LATER = 110; // from a cause to what follows it
const SLOT = 330;
const HY = 460;

/* Returns the blocks by name, the screens as rectangles on the floor, and hx, hy, hz from the middle of the room to its walls. */
export function layout({ model, screens }) {
  const blocks = new Map();
  const add = (id, kind, after, more = {}) => {
    const known = blocks.get(id);
    if (!known) blocks.set(id, { id, kind, after: [...new Set(after)], y: TIER[kind], x: 0, slot: null, page: null, placed: false, ...more });
    else if (kind === 'worker' && known.kind === 'worker') known.after = [...new Set([...known.after, ...after])];
  };
  for (const c of model.commands) add(c.name, 'command', c.on.map((o) => o.name), { actor: c.actor, context: c.context });
  for (const e of model.events.values()) add(e.name, 'event', e.emittedBy.map((by) => (by.kind === 'command' ? by.name : by.worker)).filter(Boolean));
  for (const v of model.views) add(v.name, 'view', v.sources.map((s) => s.name));
  for (const p of model.policies) {
    const after = [p.trigger.event, ...p.from.map((f) => f.name)].filter(Boolean);
    for (const rule of p.rules) if (rule.worker) add(rule.worker, 'worker', after);
  }
  const all = [...blocks.values()];
  const of = (kind) => all.filter((b) => b.kind === kind);
  const causes = (b) => b.after.map((id) => blocks.get(id)).filter(Boolean);

  /* ---------- slots ---------- */
  const taken = { command: new Set(), event: new Set(), view: new Set(), worker: new Set() };
  let slots = 0;
  const claim = (b, slot) => {
    b.slot = slot;
    taken[b.kind].add(slot);
    slots = Math.max(slots, slot + 1);
  };
  for (const s of screens.screens) {
    const first = slots;
    for (const kind of ['command', 'view']) {
      s.parts.map((id) => blocks.get(id)).filter((b) => b?.kind === kind && b.slot === null).forEach((b, i) => {
        b.page = s.id;
        claim(b, first + i);
      });
    }
  }
  for (const b of of('command')) if (b.slot === null) claim(b, slots);
  // The rest stand as near as they can to what causes them.
  for (const b of [...of('event'), ...of('view'), ...of('worker')]) {
    if (b.slot !== null) continue;
    const near = causes(b).find((c) => c.slot !== null)?.slot ?? 0;
    const open = Array.from({ length: slots }, (_, i) => i).filter((i) => !taken[b.kind].has(i));
    open.sort((i, j) => Math.abs(i - near) - Math.abs(j - near));
    claim(b, open[0] ?? slots);
  }

  /* ---------- time ---------- */
  const last = {};
  const place = (b) => {
    if (b.placed) return;
    let x = Math.max(b.kind in last ? last[b.kind] + STEP : 0, ...causes(b).filter((c) => c.placed).map((c) => c.x + LATER));
    const under = () => all.find((o) => o.placed && o.page && o.slot === b.slot && Math.abs(o.x - x) < STEP);
    if (b.page) for (let hit = under(); hit; hit = under()) x = hit.x + STEP;
    b.x = x;
    b.placed = true;
    last[b.kind] = x;
  };
  const latest = (b) => Math.max(0, ...causes(b).map((c) => c.x));
  for (const c of of('command')) {
    causes(c).forEach(place);
    place(c);
    of('event').filter((e) => e.after.includes(c.id)).forEach(place);
  }
  of('event').forEach(place);
  of('view').sort((a, b) => latest(a) - latest(b)).forEach(place);
  of('worker').sort((a, b) => latest(a) - latest(b)).forEach(place);

  /* ---------- the screens, and the size of the room ---------- */
  const pages = screens.screens.map((s) => {
    const own = all.filter((b) => b.page === s.id);
    const suggested = s.parts.every((id) => !screens.els[id].screen);
    const who = suggested ? `${s.actor}, suggested` : s.actor;
    const x = Math.min(...own.map((b) => b.x)) - W / 2 - 20;
    const wide = Math.max(Math.max(...own.map((b) => b.x)) + W / 2 + 20 - x, s.id.length * 12 + who.length * 10.4 + 70);
    const rows = own.map((b) => b.slot);
    return { id: s.id, who, suggested, x, wide, from: Math.min(...rows), to: Math.max(...rows), empty: !own.length };
  }).filter((p) => !p.empty);

  const lo = Math.min(...(all.length ? all : [{ x: 0 }]).map((b) => b.x - W / 2), ...pages.map((p) => p.x));
  const hi = Math.max(...(all.length ? all : [{ x: 0 }]).map((b) => b.x + W / 2), ...pages.map((p) => p.x + p.wide));
  const middle = (lo + hi) / 2;
  const zOf = (slot) => (slot - (Math.max(slots, 1) - 1) / 2) * SLOT;
  for (const b of all) {
    b.x -= middle;
    b.z = zOf(b.slot);
  }
  for (const p of pages) {
    p.x -= middle;
    p.y = zOf(p.from) - 180;
    p.tall = zOf(p.to) + 132 - p.y;
  }
  return { blocks, pages, hx: Math.max(HY, (hi - lo) / 2 + 45), hy: HY, hz: (Math.max(slots, 1) * SLOT) / 2 + 130 };
}
