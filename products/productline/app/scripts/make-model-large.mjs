// Writes e2e-productline/fixtures/model-large.dsl, the 72 kB model of spec 078 SC-003: 240 commands in 20 contexts, as
// productline's mock makes it. Run it by hand to make the fixture again.
import fs from "node:fs";

/* Each context, what it is for, the three things in it, and the things of other contexts it reacts to. */
const SHOP = [
  ['Catalog', 'What the shop sells', ['Product', 'Price', 'Photo'], ['SupplierOrder']],
  ['Stock', 'How many there are, and where', ['StockItem', 'Bin', 'StockCount'], ['Product', 'Order']],
  ['Orders', 'What people buy', ['Order', 'OrderLine', 'Basket'], ['Payment']],
  ['Payments', 'Money coming in', ['Payment', 'Refund', 'Card'], ['ReturnRequest']],
  ['Billing', 'Invoices and tax', ['Invoice', 'TaxRate', 'CreditNote'], ['Order', 'Refund']],
  ['Shipping', 'Getting orders to people', ['Shipment', 'Parcel', 'Carrier'], ['PickList']],
  ['Returns', 'What comes back', ['ReturnRequest', 'Inspection', 'ReturnLabel'], ['Complaint']],
  ['Customers', 'Who buys', ['Profile', 'Address', 'Consent'], []],
  ['Support', 'Questions and complaints', ['Ticket', 'Answer', 'Complaint'], ['Shipment']],
  ['Reviews', 'What people think of it', ['Review', 'Rating', 'Question'], ['Parcel']],
  ['Marketing', 'Bringing people in', ['Campaign', 'Coupon', 'Audience'], ['Consent']],
  ['Loyalty', 'Rewards for coming back', ['Reward', 'PointsAccount', 'Tier'], ['Order', 'Review']],
  ['Search', 'Finding a product', ['SearchTerm', 'Synonym', 'SearchFilter'], ['Product', 'Rating']],
  ['Suppliers', 'Where products come from', ['Supplier', 'Contract', 'SupplierOrder'], ['StockCount']],
  ['Warehouse', 'Picking and packing', ['PickList', 'Pallet', 'Dock'], ['Order']],
  ['Staff', 'Who works here', ['Employee', 'Shift', 'Permission'], []],
  ['Fraud', 'Payments that look wrong', ['RiskCheck', 'BlockedCard', 'Alert'], ['Payment', 'Card']],
  ['Reporting', 'Numbers for the managers', ['Report', 'Dashboard', 'ExportFile'], ['Invoice']],
  ['Messages', 'Mail and notifications', ['Message', 'Template', 'Channel'], ['Shipment', 'Ticket', 'Coupon']],
  ['Finance', 'Money going out', ['Payout', 'Budget', 'Expense'], ['CreditNote', 'SupplierOrder']],
];
const ACTS = [['add', 'added'], ['change', 'changed'], ['check', 'checked'], ['remove', 'removed']];
const ACTORS = ['Shopper', 'Clerk', 'Manager'];

const camel = (name) => name[0].toLowerCase() + name.slice(1);
const kebab = (name) => camel(name).replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function thingText(thing, actor) {
  const id = `${camel(thing)}Id`;
  const commands = ACTS.map(([verb, done]) => `  ${actor} -> ${verb}${thing}(${id}: id, note: text) in ${thing}(${id})
    @trigger(type=ui, name="${thing}Page")
    --[the note is empty]--> reject NOTE_MISSING
    --[default]--> [${kebab(thing)}-${done} { ${id}, note }]
`);
  const sources = ACTS.map(([, done]) => `${kebab(thing)}-${done}*(${id})`).join(', ');
  return `  boundary ${thing}(${id})

${commands.join('\n')}
  readmodel Current${thing}s(${id}: id) = [${sources}] => { ${id}: id, note: text }
`;
}

function contextText([name, about, things, hears], i) {
  const heard = SHOP.flatMap((other) => other[3]);
  const published = things.filter((thing) => heard.includes(thing)).map((thing) => `${kebab(thing)}-added`);
  const reactions = hears.map((thing, n) => `  ${kebab(thing)}-added { ${camel(thing)}Id }
    -> ${kebab(name)}-${kebab(thing)}-worker -> add${things[n]}(${camel(things[n])}Id)
`);
  return `context ${name} {
  description: ${about}
${published.length ? `  publishes: ${published.join(', ')}\n` : ''}
${[...things.map((thing, n) => thingText(thing, ACTORS[(i + n) % ACTORS.length])), ...reactions].join('\n')}}
`;
}

const text = `system Shop {
  event-naming: kebab
}

${ACTORS.map((name) => `actor ${name} { auth: session }`).join('\n')}

${SHOP.map(contextText).join('\n')}`.trimEnd();
fs.writeFileSync(new URL("../e2e-productline/fixtures/model-large.dsl", import.meta.url), `${text}\n`);
