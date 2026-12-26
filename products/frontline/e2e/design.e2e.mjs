// SC-004: the design page in a real browser, from a file, with the network off and scripts off. Run after `npx playwright install chromium`: node --test e2e/design.e2e.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';
import { frontline, flowsOf } from '../src/index.js';
import { drawPage, readTokens, writeTokens, TOKENS, PLAIN } from '../src/design.js';

const { parse } = createRequire(import.meta.url)('eventline-axi/parser');
const { check } = createRequire(import.meta.url)('eventline-axi');
const at = (file) => fileURLToPath(new URL(file, import.meta.url));
const MODELS = ['../../productline/app/src/examples/frontline/tool-library.dsl', '../test/fixtures/billing-front.dsl', '../test/fixtures/flows.dsl'];
const LAID_OUT = '../test/fixtures/tool-library.dsl'; // the mock's library, with cards, a side column, filters and row buttons
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frontline-design-'));
// Names longer than a phone is wide.
const LONG = `actor Ann
Ann -> verifySubscriptionPaymentMethod(subscriptionPaymentMethodVerificationReference: text)
  @trigger(type=ui, name="SubscriptionPaymentMethodVerificationRequiredPage")
  --[p]--> reject SUBSCRIPTION_PAYMENT_METHOD_VERIFICATION_REQUIRED
  --[default]--> [verified { subscriptionPaymentMethodVerificationReference }]
flow VerifySubscriptionPaymentMethodVerification { verifySubscriptionPaymentMethod }
`;
fs.writeFileSync(path.join(dir, 'long.dsl'), LONG);
// The mock's two brands, and one with every size at its largest and text that needs the contrast rule.
const MOCKS = '../../../specs/068-frontline/mocks/models/';
const largest = { ...PLAIN, ...Object.fromEntries(TOKENS.filter(([, kind]) => kind === 'dimension').map(([name, , , , [, max]]) => [name, `${max}px`])), 'color.canvas': '#777777', 'color.accent': '#ffee00', 'color.nav': '#808080' };
const brand = (name) => fs.readFileSync(at(`${MOCKS}${name}.tokens.json`), 'utf8');
const pages = [...MODELS.map((m) => [at(m)]), [path.join(dir, 'long.dsl')], [at(LAID_OUT), 'tool-library', brand('tool-library')], [at(MODELS[1]), 'billing', brand('billing')], [at(LAID_OUT), 'largest', writeTokens(largest)]].map(([m, tokens, text]) => {
  const model = path.basename(m);
  const file = tokens ? `${model} in ${tokens}` : model;
  const r = frontline(fs.readFileSync(m, 'utf8'), { parse, check, file: model });
  const out = path.join(dir, `${file}.html`);
  const read = tokens && readTokens(text);
  if (read) assert.deepEqual(read.problems, []);
  fs.writeFileSync(out, drawPage(r, { file: model, ...(read && { theme: read.theme, tokens }) }));
  return { file, r, url: pathToFileURL(out).href };
});

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); fs.rmSync(dir, { recursive: true }); });
const open = async (url, options) => {
  const context = await browser.newContext({ offline: true, ...options });
  const page = await context.newPage();
  await page.goto(url);
  return page;
};
const shown = (page) => page.locator('main > section:visible');
const outline = (link, act) => link.evaluate((e, a) => { e[a](); const s = getComputedStyle(e); return `${s.outline} ${s.boxShadow}`; }, act);
const idOf = async (page) => { assert.equal(await shown(page).count(), 1); return shown(page).getAttribute('id'); };

for (const { file, r, url } of pages) {
  test(`${file}: clicking from the overview reaches every screen, state and stop, and back returns`, async () => {
    const page = await open(url, { javaScriptEnabled: false });
    const all = await page.locator('main > section').evaluateAll((els) => els.map((e) => e.id));
    const reached = new Set([await idOf(page)]);
    const queue = ['top'];
    while (queue.length) {
      const from = queue.shift();
      const go = () => page.goto(`${url}#${from}`);
      await go();
      const links = await shown(page).locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href').slice(1)));
      for (const id of new Set(links)) {
        if (reached.has(id)) continue;
        await go();
        await shown(page).locator(`a[href="#${id}"]`).first().click();
        assert.equal(await idOf(page), id);
        reached.add(id);
        queue.push(id);
      }
    }
    assert.deepEqual([...reached].sort(), all.sort());
    await page.goto(`${url}#top`);
    await shown(page).locator('a').first().click();
    await page.goBack();
    assert.equal(await idOf(page), 'top');
    await page.context().close();
  });

  test(`${file}: the keyboard walks each flow to its end, with the focus always marked`, async () => {
    const page = await open(url, { javaScriptEnabled: false });
    for (const [i, flow] of flowsOf(r).entries()) {
      await page.goto(`${url}#f${i + 1}-1`);
      for (let stop = 1; stop <= flow.stops.length; stop++) {
        const next = shown(page).locator('.is-next, .p-next').first();
        for (let tabs = 0; tabs < 60 && !(await next.evaluate((e) => e === document.activeElement)); tabs++) await page.keyboard.press('Tab');
        // Focus adds a light ring, to the one the next button has too, so it shows on a dark brand.
        const light = async (act) => (await outline(next, act)).split('rgb(255, 255, 255)').length - 1;
        assert.equal(await light('focus') - await light('blur'), 1, `stop ${stop}: the focus shows`);
        await next.focus();
        await page.keyboard.press('Enter');
        assert.equal(await idOf(page), stop < flow.stops.length ? `f${i + 1}-${stop + 1}` : `f${i + 1}-end`);
      }
    }
    await page.context().close();
  });

  for (const width of [1280, 390]) {
    test(`${file}: no serious accessibility problem and no sideways scroll at ${width} px`, async () => {
      const page = await open(url, { bypassCSP: true, viewport: { width, height: 800 } });
      for (const id of await page.locator('main > section').evaluateAll((els) => els.map((e) => e.id))) {
        await page.goto(`${url}#${id}`);
        const { violations } = await new AxeBuilder({ page }).analyze();
        assert.deepEqual(violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${id}: ${v.id}: ${v.nodes[0].html}`), []);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${id} scrolls sideways`);
      }
      await page.context().close();
    });
  }
}

test('FR-029: a click anywhere on a row opens its screen, a button in the row does not, and the way back returns', async () => {
  const model = fs.readFileSync(at(LAID_OUT), 'utf8').replace('part="Loans")', 'part="Loans") @front.opens("ToolPage")');
  const out = path.join(dir, 'rows.html');
  fs.writeFileSync(out, drawPage(frontline(model, { parse, check, file: 'rows.dsl' }), { file: 'rows.dsl' }));
  const page = await open(pathToFileURL(out).href, { javaScriptEnabled: false });
  const name = () => shown(page).locator('h1').textContent();
  const corner = async (what) => { const box = await what.boundingBox(); await page.mouse.click(box.x + 5, box.y + box.height - 5); };
  for (const [screen, row] of [['Catalogue', '.g-cards li'], ['My loans', '.g-table tbody tr']]) {
    await page.goto(`${pathToFileURL(out).href}#top`);
    await shown(page).getByRole('link', { name: screen, exact: true }).click();
    const from = await name();
    if (row.includes('tr')) { await shown(page).getByRole('button', { name: 'Cancel reservation' }).nth(1).click(); assert.equal(await name(), from); }
    await corner(shown(page).locator(row).nth(1));
    assert.equal(await name(), 'ToolPage', screen);
    await shown(page).getByRole('link', { name: `Back to ${screen}` }).click();
    assert.equal(await name(), from);
  }
  await page.context().close();
});
