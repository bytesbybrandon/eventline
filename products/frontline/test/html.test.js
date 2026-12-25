import test from 'node:test';
import assert from 'node:assert/strict';
import { frontline } from '../src/index.js';
import { parse, check, fixture, FIXTURES } from './helpers.js';

const html = (name, text = fixture(name)) => frontline(text, { parse, check, file: name }).html;
const has = (page, s) => assert.ok(page.includes(s), `missing: ${s}`);

test('billing: every element of contract 1.5 is on the page with its line', () => {
  const page = html('billing.dsl');
  for (const s of [
    'InvoicesPage <small>actor Customer</small>', 'Open button · POST /invoices', 'accountId <i>id</i>', 'amount <i>number</i>', '<span class="btn">openInvoice</span>',
    '<b>refused AMOUNT_INVALID</b>reason: the amount is not positive', 'no message written (check 3)', 'href="#L21">:21</a>',
    '<b>succeeded</b><div class="gap">nothing shown: no @returns, no read model here</div> <a class="cite" href="#L22">:22</a>',
    'accountId typed by the person: nothing on screen supplies it', 'billing.dsl <a class="cite" href="#L9">:9</a>, <a class="cite" href="#L19">:19-22</a>',
    'InvoiceStatusScreen <small>suggested, used by: Admin</small>', 'InvoiceStatus(invoiceId)', 'state <i>text</i>', 'refundInvoice<span class="tag">planned</span>', 'keyed by invoiceId',
    '<b>refused ALREADY_REFUNDED</b>reason: the invoice was refunded before', 'OverdueInvoicesScreen <small>suggested, who reads it not stated</small>', 'invoiceId <i>id</i>', 'daysLate <i>number</i>',
    'one, list or page not stated', 'also read by a timer policy (:34): meant for people?', 'who reads it not stated',
    '@trigger(type=ui, name=&quot;InvoiceStatusScreen&quot;, part=&quot;refundInvoice&quot;)', '<b>loading</b><span class="tag">convention</span>',
    'sendReminder (reminder-sender, every 1 hours, <a class="cite" href="#L33">:33-35</a>)', 'sendInvoiceEmail (mailer, <a class="cite" href="#L43">:43-44</a>)', 'no flow: the prototype has no path',
    '<a class="cite" href="#L24">billing.dsl:24</a>', 'nothing to check, since no read model says returns=list or page',
  ]) has(page, s);
});

test('billing-front: the message is on the AMOUNT_INVALID state with both lines', () => {
  has(html('billing-front.dsl'), '<b>refused AMOUNT_INVALID</b>"Enter an amount above zero"<br><span class="cite">message <a class="cite" href="#L21">:21</a>, code <a class="cite" href="#L22">:22</a></span>');
});

test('twitter-ui: the Timeline page has rows, page controls and its states', () => {
  const page = html('twitter-ui.dsl');
  for (const s of ['Timeline · UserTimeline(userId)', 'previous page · next page', 'empty-state text not written (check 4)', '<b>not caught up yet</b>', '<b>not found</b><span class="tag">convention</span>', 'media <i>optional, type not stated</i>']) has(page, s);
});

test('every link points at a line of the page, and the page loads nothing from outside', () => {
  for (const name of FIXTURES) {
    const page = html(name);
    const anchors = new Set([...page.matchAll(/id="(L\d+)"/g)].map((m) => m[1]));
    for (const [, target] of page.matchAll(/href="#(L\d+)"/g)) assert.ok(anchors.has(target), `${name} #${target}`);
    assert.doesNotMatch(page, /https?:\/\//);
    assert.doesNotMatch(page, /\b(?:src|href)\s*=\s*"(?!#)/);
    assert.doesNotMatch(page, /url\((?!#)/);
    assert.doesNotMatch(page, /<(?:script|iframe|img|link)\b/);
  }
});

test('the same model gives the same bytes (FR-008), and model text is escaped', () => {
  for (const name of FIXTURES) assert.equal(html(name), html(name));
  const page = html('m.dsl', 'actor User {}\nUser -> c(a) // <b>&\n  --[a < b]--> reject NO\n  --[default]--> [e { a }]\n');
  has(page, '// &lt;b&gt;&amp;');
  assert.doesNotMatch(page, /<b>&/);
});
