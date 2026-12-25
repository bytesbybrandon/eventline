// The room on the home page and in the docs: eight blocks, and the two walls and the floor they line up with.
// x is time (Model), z is where a thing runs (Architecture) and y is its tier, which both share. The floor (Screens) is x and z.
// So each drawing is the same set of blocks seen from another side, and nothing moves when the view does.
// The places are set by hand for billing.dsl; the names and the links between them are the model's.
import { esc } from './shared.js';

const HALF = 460; // from the middle of the room to each wall
const W = 250; // a block along x, y and z
const H = 104;
const D = 230;
const TIER = { command: -240, event: -60, view: 120, worker: 300 };
const KIND = { command: ['command', 'handler'], event: ['event', 'stored fact'], view: ['read model', 'table'], worker: ['automation', 'worker'] };
const FACT = { command: ['a command', 'in the Billing service'], event: ['an event', 'in the event store'], view: ['a read model', 'in the read model store'], worker: ['an automation', 'a background worker'] };

export const human = (name) => {
  const words = name.replace(/_/g, ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const field = (label, value) => `<span class="ui-field"><i>${label}</i><u>${value}</u></span>`;
const title = (id) => `<b data-human="${id}">${human(id)}</b>`;
const press = (id) => `<em data-human="${id}">${human(id)}</em>`;
const row = (invoice, days) => `<span class="ui-row"><i>${invoice}</i><i>${days} days</i></span>`;

const BLOCKS = [
  { id: 'openInvoice', kind: 'command', x: -280, z: -165, page: 'InvoicesPage', top: title('openInvoice') + field('Amount', '1240') + press('openInvoice') },
  { id: 'refundInvoice', kind: 'command', x: 20, z: 165, page: 'BillingAdminPage', top: title('refundInvoice') + field('Invoice', 'inv-2003') + field('Amount', '310') + press('refundInvoice') },
  { id: 'invoice-opened', kind: 'event', x: -170, z: -165 },
  { id: 'invoice-refunded', kind: 'event', x: 130, z: 165 },
  { id: 'OverdueInvoices', kind: 'view', x: -5, z: -165, page: 'InvoicesPage', top: title('OverdueInvoices') + row('inv-2041', 31) + row('inv-2003', 18) + row('inv-1965', 6) },
  { id: 'InvoiceStatus', kind: 'view', x: 290, z: 165, page: 'BillingAdminPage', top: `${title('InvoiceStatus')}<strong>open</strong><i>inv-2003</i>` },
  { id: 'mailer', kind: 'worker', x: -110, z: -165 },
  { id: 'reminder-sender', kind: 'worker', x: 190, z: 165 },
];
const byId = new Map(BLOCKS.map((b) => [b.id, b]));
const names = new Map(BLOCKS.map((b) => [b.id, b.id])); // what each block is called now

/* ---------- the drawings on the walls ---------- */

const text = (x, y, s, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${esc(s)}</text>`;
const print = (b, cx, cy, w, h) => `<rect class="print" data-block="${b.id}" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}"/>`;
const plate = (side, name, asks, body) => `<svg class="plate plate--${side}" viewBox="-460 -460 920 920" width="920" height="920">
  <defs><marker id="tip-${side}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path class="tip" d="M0 0L10 5L0 10z"/></marker></defs>
  ${text(-440, -402, name, 'sign')}<text x="440" y="-405" class="asks" text-anchor="end">${asks}</text>${body}</svg>`;
const arrows = (side, paths) => paths.map((d) => `<path class="wire" d="${d}" marker-end="url(#tip-${side})"/>`).join('');

function modelPlate() {
  const links = [
    'M-225 -188V-114', 'M75 -188V-114', 'M-75 -112V-186', // commands record, and refundInvoice reads invoice-opened
    'M-90 -8V66', 'M-58 -8V30H188V66', 'M222 -8V66', // the read models
    'M-170 -8V246', 'M95 172V246', // the automations
    'M-405 408H415', // time
  ];
  return plate('model', 'Model', 'What does it do?', BLOCKS.map((b) => print(b, b.x, TIER[b.kind], W, H)).join('') + arrows('model', links) + text(-405, 436, 'first', 'small') + text(372, 436, 'later', 'small'));
}

function archPlate() {
  const group = (kind, name) => `<rect class="group" x="-300" y="${TIER[kind] - 86}" width="600" height="148"/>${text(-280, TIER[kind] - 64, name, 'small')}`;
  const links = ['M-165 -362V-328', 'M165 -362V-328', 'M0 -178V-148', 'M0 2V32', 'M0 182V212', 'M-300 -60H-356V300H-302'];
  return plate('arch', 'Architecture', 'How does it run?', `${group('command', 'Billing service')}${group('event', 'event store')}${group('view', 'read models')}${group('worker', 'workers')}
    <text x="-165" y="-370" class="small" text-anchor="middle">Customer</text><text x="165" y="-370" class="small" text-anchor="middle">Admin</text>${BLOCKS.map((b) => print(b, b.z, TIER[b.kind], D, H)).join('')}${arrows('arch', links)}`);
}

function screensPlate() {
  const page = (x, y, w, h, name, who) => `<rect class="page" x="${x}" y="${y}" width="${w}" height="${h}"/>${text(x + 20, y + 40, name, 'name')}<text x="${x + w - 20}" y="${y + 39}" class="small" text-anchor="end">${who}</text>`;
  return plate('screens', 'Screens', 'What do people see?', page(-425, -345, 565, 312, 'InvoicesPage', 'Customer') + page(-125, -15, 560, 312, 'BillingAdminPage', 'Admin, suggested') + BLOCKS.filter((b) => b.page).map((b) => print(b, b.x, b.z, W, D)).join(''));
}

/* ---------- building it ---------- */

function blockHtml(b, i) {
  const [seen, runs] = KIND[b.kind];
  const name = `<b data-name="${b.id}">${b.id}</b>`;
  return `<div class="block block--${b.kind}${b.page ? ' has-top' : ''}" data-block="${b.id}" tabindex="0" role="button" aria-pressed="false" aria-label="${b.id}, ${seen}" style="--x:${b.x}px;--y:${TIER[b.kind]}px;--z:${b.z}px;--i:${i}">
    <div class="face face--front">${name}<i>${seen}</i></div>
    <div class="face face--left">${name}<i data-runs="${b.id}">${runs}</i></div>
    <div class="face face--top">${b.top ? `<div class="ui">${b.top}</div>` : ''}</div>
  </div>`;
}

export function build(room) {
  room.innerHTML = `<div class="wall wall--model"></div><div class="wall wall--arch"></div><div class="wall wall--screens"></div>
    ${modelPlate()}${archPlate()}${screensPlate()}
    <div class="thread thread--model"></div><div class="thread thread--arch"></div><div class="thread thread--screens"></div>
    ${BLOCKS.map(blockHtml).join('')}`;
}

/* Marks one block, its print on each wall, and the threads that join them. */
export function select(room, id) {
  const b = byId.get(id);
  const y = TIER[b.kind];
  for (const el of room.querySelectorAll('[data-block]')) {
    el.classList.toggle('is-on', el.dataset.block === id);
    if (el.classList.contains('block')) el.setAttribute('aria-pressed', String(el.dataset.block === id));
  }
  const [toModel, toArch, toScreens] = room.querySelectorAll('.thread');
  const span = (el, wide, long, transform) => {
    el.style.cssText = `width:${wide}px;height:${long}px;left:${-wide / 2}px;top:${-long / 2}px;transform:${transform}`;
  };
  const back = b.z - D / 2 + HALF;
  const side = HALF - b.x - W / 2;
  const down = HALF - y - H / 2;
  span(toModel, back, 8, `translate3d(${b.x}px,${y}px,${back / 2 - HALF}px) rotateY(90deg)`);
  span(toArch, side, 8, `translate3d(${HALF - side / 2}px,${y}px,${b.z}px)`);
  span(toScreens, 8, down, `translate3d(${b.x}px,${HALF - down / 2}px,${b.z}px)`);
  toScreens.hidden = !b.page;
}

export function rename(room, id, name) {
  names.set(id, name);
  for (const el of room.querySelectorAll(`[data-name="${id}"]`)) el.textContent = name;
  for (const el of room.querySelectorAll(`[data-human="${id}"]`)) el.textContent = human(name);
  room.querySelector(`.block[data-block="${id}"]`).setAttribute('aria-label', `${name}, ${KIND[byId.get(id).kind][0]}`);
}

/* Says how a block runs, on the side that faces Architecture. */
export function runsAs(room, id, how) {
  room.querySelector(`[data-runs="${id}"]`).textContent = how;
}

export function tell(id, on) {
  const b = byId.get(id);
  const [what, where] = FACT[b.kind];
  return `<b>${esc(names.get(id))}</b> ${[what, on.arch && where, on.screens && (b.page ? `on ${b.page}` : 'on no screen')].filter(Boolean).join(', ')}`;
}
