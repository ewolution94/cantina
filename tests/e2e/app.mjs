// What Folio's runner needs to know about Cantina (folio/e2e/README.md). From development/:
//   node folio/e2e/run.mjs cantina [--grep words]
// The menu is made up and read from the server's cache file, so Kochwerk is never asked.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { berlinDate } from '../../server/kochwerk.mjs';

const plus = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekday = (iso) => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
const today = berlinDate();
const monday = plus(today, -weekday(today));
const days = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11].map((n) => plus(monday, n));
/** The day the app opens on: today, or the coming Monday. */
const shown = weekday(today) > 4 ? plus(monday, 7) : today;
const both = (de, en) => ({ de, en });
const dish = (id, de, en, more) => ({ id, name: both(de, en), diet: 'vegan', feats: ['vegan'], allergens: ['A', 'H'], additives: ['1'], price: 5.8, nutrition: { kcal: 640, kj: 2680, protein: 21, carbs: 80, sugar: 9, fat: 22, saturated: 4, salt: 2 }, co2: { g: 420, rating: 'A' }, ...more });
const menu = (base) =>
  Object.fromEntries(
    days.map((d, i) => [
      d,
      [
        { id: 'grill', name: both('Grill', 'Grill station'), dishes: [dish(base + i * 10 + 1, 'Linsencurry', 'Lentil curry'), dish(base + i * 10 + 2, 'Hähnchen mit Reis', 'Chicken and rice', { diet: 'poultry', feats: [], price: 7.4 })] },
        { id: 'pasta', name: both('Nudeln', 'Pasta'), dishes: [dish(base + i * 10 + 3, `Nudeln Tag ${i}`, `Pasta of day ${i}`, { diet: 'vegetarian', feats: ['vegetarian'] })] },
      ],
    ]),
  );
const hours = [...Array(5).fill([['11:30', '14:00']]), [], []];
const doc = {
  version: 1,
  today,
  location: { id: 1800, name: 'Kochwerk' },
  outlets: ['Elbe', 'Bistro Boulevard', 'Steelrunner'].map((name, i) => ({ id: i + 1, name: `Kochwerk ${name}`, order: i, image: null, hours, note: null })),
  days,
  menus: { 1: menu(1000), 2: menu(2000) },
  assortments: { 1: [{ id: 'sortiment', name: both('Sortiment', 'Assortment'), from: null, to: null, sections: [{ id: 'salat', name: both('Salat', 'Salad'), dishes: [dish(9001, 'Beilagensalat', 'Side salad')] }] }] },
  meta: { features: { vegan: both('Vegan', 'Vegan'), vegetarian: both('Vegetarisch', 'Vegetarian') }, allergens: { A: both('Gluten', 'Gluten'), H: both('Milch', 'Milk') }, additives: { 1: both('mit Farbstoff', 'with colouring') } },
};
const first = 1001 + days.indexOf(shown) * 10;
const settings = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('cantina:settings')));
const row = (page, name) => page.locator('main').getByText(name, { exact: true }).first();

export default {
  start: {
    env: ({ data }) => {
      const file = path.join(data, 'menu.json');
      writeFileSync(file, JSON.stringify({ revision: 4, doc, fetchedAt: new Date().toISOString() }));
      return { CANTINA_CACHE: file, CANTINA_TTL: '100000', CANTINA_ORIGIN: 'http://127.0.0.1:9' };
    },
  },
  align: ['header .inner', 'main'],
  pages: [
    { name: 'outlet', path: '/elbe', ready: '.day-title' },
    { name: 'overview', path: '/overview', ready: '.day-title' },
    { name: 'no menu', path: '/steelrunner', ready: '.day-title' },
    { name: 'dish', path: `/elbe?dish=${first}`, ready: 'dialog[open] h2' },
  ],
  storage: [
    {
      key: 'cantina:settings',
      value: { theme: 'dark', language: 'en', outlet: 1, startOutlet: 'last', tabOrder: [0, 2, 1, 3], hiddenTabs: [3], simple: false, diet: 'all', noPork: true, avoid: ['H'], hide: false, favorites: ['linsencurry', 'grünkohl'], favoriteNames: { linsencurry: { de: 'Linsencurry', en: 'Lentil curry' }, grünkohl: { de: 'Grünkohl', en: 'Kale' } }, favoriteHint: true },
      precious: true,
    },
    { key: 'cantina:menu', value: { ...doc, fetchedAt: new Date().toISOString() } },
  ],
  sheets: [
    { name: 'settings', opener: (page) => page.locator('ewo-settings-button button').first() },
    { name: 'favourites', opener: (page) => page.getByRole('button', { name: 'Favourites' }).first() },
    { name: 'search', opener: (page) => page.getByRole('button', { name: 'Search' }).first() },
  ],

  tests: {
    'the menu saved on the device is no use: the page still loads the new one': async (t) => {
      for (const bad of ['{"version":1}', '{"version":1,"outlets":[],"days":null}', JSON.stringify({ ...doc, menus: null })]) {
        const page = await t.page({ ...t.PHONE, storage: { 'cantina:menu': bad } });
        await page.goto(`${t.base}/elbe`);
        await row(page, 'Lentil curry').waitFor({ timeout: 5000 });
      }
    },
    'a link with a day that does not exist opens today': async (t) => {
      for (const day of ['2026-13-45', '2026-02-31', '0000-00-00']) {
        const page = await t.page(t.PHONE);
        await page.goto(`${t.base}/elbe/${day}`);
        await row(page, 'Lentil curry').waitFor({ timeout: 5000 });
      }
    },
    'a link to a dish that is gone leaves no trace in the address': async (t) => {
      const page = await t.page(t.PHONE);
      await page.goto(`${t.base}/elbe?dish=77`);
      await row(page, 'Lentil curry').waitFor();
      await t.until(() => new URL(page.url()).search === '', 'the address without the dish', 3000);
    },
    'no answer at first: the menu comes by itself': async (t) => {
      t.quiet(/502/);
      const page = await t.page({ ...t.PHONE, worker: false });
      await page.clock.install();
      let down = true;
      await page.route('**/api/menu', (route) => (down ? route.fulfill({ status: 502, body: '{}' }) : route.continue()));
      await page.goto(`${t.base}/elbe`);
      await page.getByText('The menu didn’t load').waitFor();
      down = false;
      await page.clock.fastForward(65_000);
      await row(page, 'Lentil curry').waitFor({ timeout: 4000 });
    },
    'a request that never ends does not stop the next one': async (t) => {
      t.quiet(/ERR_FAILED|abort/i);
      const page = await t.page({ ...t.PHONE, worker: false });
      await page.clock.install();
      let hang = true;
      await page.route('**/api/menu', (route) => (hang ? undefined : route.continue()));
      await page.goto(`${t.base}/elbe`);
      await page.waitForTimeout(400);
      hang = false;
      for (let i = 0; i < 4; i++) await page.clock.fastForward(35_000);
      await row(page, 'Lentil curry').waitFor({ timeout: 4000 });
    },
    'a dish found in the search: the page behind it stays put': async (t) => {
      const page = await t.page(t.PHONE);
      await page.goto(`${t.base}/elbe`);
      await page.getByRole('button', { name: 'Search' }).first().click();
      await page.keyboard.type('chicken');
      await page.keyboard.press('Enter');
      await page.locator('dialog[open] h2').getByText('Chicken and rice').waitFor();
      await page.waitForTimeout(800);
      assert.ok(await page.evaluate(() => document.documentElement.classList.contains('sheet-open')), 'the page scrolls behind the sheet');
      await page.keyboard.press('Escape');
      await t.until(() => page.evaluate(() => !document.documentElement.classList.contains('sheet-open')), 'the page free again');
    },
    'the search closed and opened at once is open': async (t) => {
      const page = await t.page({ ...t.DESK, reducedMotion: 'no-preference' });
      await page.goto(`${t.base}/elbe`);
      await row(page, 'Lentil curry').waitFor();
      for (let i = 0; i < 3; i++) await page.keyboard.press('ControlOrMeta+k');
      await page.waitForTimeout(900);
      assert.ok(await page.locator('dialog[open] input').isVisible());
    },
    'closing a dish twice does not leave the app': async (t) => {
      const page = await t.page(t.PHONE);
      await page.goto(`${t.base}/how-it-was`);
      await page.goto(`${t.base}/elbe`);
      await row(page, 'Lentil curry').click();
      await page.locator('dialog[open] .close').waitFor();
      await page.evaluate(() => { const b = document.querySelector('dialog[open] .close'); b.click(); b.click(); });
      await page.waitForTimeout(900);
      assert.equal(new URL(page.url()).pathname, '/elbe');
      assert.equal(await page.locator('dialog[open]').count(), 0);
    },
    'two tabs: a favourite saved in one stays when the other saves': async (t) => {
      const one = await t.page(t.PHONE);
      await one.goto(`${t.base}/elbe?dish=${first}`);
      const two = await one.context().newPage();
      await two.goto(`${t.base}/elbe?dish=${first + 1}`);
      for (const page of [one, two]) await page.locator('dialog[open]').getByRole('button', { name: /favourite/i }).click();
      await one.waitForTimeout(300);
      assert.deepEqual((await settings(one)).favorites.sort(), ['hähnchen mit reis', 'linsencurry']);
    },
    'missing files are a 404, odd addresses no server error': async (t) => {
      assert.equal((await fetch(`${t.base}/assets/index-gone1234.js`)).status, 404);
      assert.ok((await fetch(`${t.base}//`)).status < 500);
      assert.ok((await fetch(`${t.base}/%`)).status < 500);
    },
  },
};
