// Retakes the screenshots in docs/screenshots/ from the example flight.
//
//   npm run screenshots            all of them
//   npm run screenshots -- phone   only the ones whose name contains "phone"
//
// Starts the Vite dev server, drives a headless Chrome through playwright-core and writes
// the JPEGs. Needs Google Chrome (or set CHROME to another Chromium binary) and, for the
// aeronautical overlay, an OpenAIP key in OPENAIP_TOKEN or in the .env file at the root. Without
// a key the map is taken without the overlay. The shots use the dark appearance; the map and
// the printed sheet keep their colours either way.

import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer, loadEnv } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs', 'screenshots');
const example = JSON.parse(
  await readFile(join(root, 'examples', 'castellon-to-valencia.json'), 'utf8'),
);
const navlogId = example.navlogs[0].id;
// The flight is dated tomorrow, so that Open-Meteo has a forecast for it and the legs show one.
example.navlogs[0].date = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
const openaipKey =
  process.env.OPENAIP_TOKEN ?? loadEnv('screenshots', root, 'OPENAIP_').OPENAIP_TOKEN ?? '';
if (!openaipKey)
  console.warn('No OPENAIP_TOKEN: the map is taken without the aeronautical overlay.');

// Wider than the breakpoint at which the top bar folds its buttons into a menu.
const DESKTOP = { width: 1600, height: 1000 };
// Tall enough for the whole sheet: an element screenshot shows only what its scroll box shows.
const PRINT = { width: 1280, height: 1000 };
const PHONE = { width: 390, height: 664 };
const PHONE_GAP = 20;
const JPEG = { type: 'jpeg', quality: 85 };
const only = process.argv.slice(2);
const wanted = (name) => only.length === 0 || only.some((o) => name.includes(o));

// What the app finds in localStorage when it starts: the example flight with its aircraft,
// the dark appearance, satellite imagery with the overlay on, and the split desktop layout.
const storage = {
  'navlog.db': JSON.stringify({ version: 1, aircraft: example.aircraft, navlogs: example.navlogs }),
  'navlog.current': navlogId,
  'navlog.theme': 'dark',
  'navlog.layout': 'split',
  'navlog.tab': 'legs',
  'navlog.basemap': 'satellite',
  'navlog.labels': '1',
  'navlog.aero': openaipKey ? '1' : '0',
  'navlog.openaipKey': openaipKey,
};

const server = await createServer({
  root,
  logLevel: 'error',
  server: { port: 5199, strictPort: false },
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' },
);

// Every context asks Open-Meteo for the same forecast. One fetch answers them all, and it tries again
// after a 429: the runners of GitHub share their addresses, and with them the limit per address.
const OPEN_METEO = 'https://api.open-meteo.com/';
const FORECAST_TIMEOUT = 120_000;
const forecasts = new Map();
const fetchForecast = async (route) => {
  for (let attempt = 1; ; attempt++) {
    const response = await route.fetch();
    console.log(`Open-Meteo: answer ${response.status()}`);
    if (response.status() !== 429 || attempt === 5) {
      const headers = { ...response.headers() };
      // The body is already decoded and has a length of its own.
      delete headers['content-encoding'];
      delete headers['content-length'];
      return { status: response.status(), headers, body: await response.body() };
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 10_000));
  }
};
const answerForecast = async (route) => {
  const url = route.request().url();
  if (!forecasts.has(url)) forecasts.set(url, fetchForecast(route));
  const answer = await forecasts.get(url);
  if (answer.status !== 200) forecasts.delete(url);
  // The app aborts a request whose inputs it has outrun; there is nothing to answer then.
  await route.fulfill(answer).catch(() => {});
};

try {
  const newContext = (viewport, scale, phone = false) =>
    browser.newContext({
      viewport,
      deviceScaleFactor: scale,
      isMobile: phone,
      hasTouch: phone,
      colorScheme: 'dark',
    });
  const open = async (context, hash, extra = {}) => {
    await context.addInitScript(
      (items) => {
        for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
      },
      { ...storage, ...extra },
    );
    await context.route(`${OPEN_METEO}**`, answerForecast);
    const page = await context.newPage();
    page.on('pageerror', (e) => console.warn(`Page error: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') console.warn(`Console error: ${m.text()}`);
    });
    await page.goto(`${base}#/${navlogId}${hash}`);
    return page;
  };
  // The map exposes itself as window.__map in development; wait until it has drawn every tile.
  const mapIdle = async (page) => {
    await page.waitForFunction(() => '__map' in window);
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const map = window.__map;
          if (map.loaded() && map.areTilesLoaded()) resolve();
          else map.once('idle', resolve);
        }),
    );
    await page.waitForTimeout(500);
  };
  const marker = (page, index) => page.locator('.wp-marker').nth(index);
  // An empty weather field shows the forecast in italics once it is there.
  const forecastFetched = async (page) => {
    try {
      await page.locator('input.forecast').first().waitFor({ timeout: FORECAST_TIMEOUT });
    } catch (e) {
      const stored = await page.evaluate(() => {
        const n = JSON.parse(localStorage.getItem('navlog.db') ?? '{}').navlogs?.[0];
        return JSON.stringify({ date: n?.date, etd: n?.etd, forecast: n?.forecast }).slice(0, 1500);
      });
      console.warn(`No forecast in the table. Stored: ${stored}`);
      throw e;
    }
  };
  const shot = async (name, pageOrLocator, options = {}) => {
    const file = join(out, `${name}.jpg`);
    await pageOrLocator.screenshot({ path: file, ...JPEG, ...options });
    console.log(`wrote ${file}`);
  };

  // Desktop: the map with a waypoint selected and the legs below, the flight tab, the
  // aircraft dialog.
  if (['desktop-map', 'desktop-flight', 'aircraft'].some(wanted)) {
    const context = await newContext(DESKTOP, 1.6);
    const page = await open(context, '');
    await mapIdle(page);
    await marker(page, 2).click();
    await page.mouse.move(DESKTOP.width / 2, DESKTOP.height / 2);
    await mapIdle(page);
    await forecastFetched(page);
    if (wanted('desktop-map')) await shot('desktop-map', page);
    await page.getByRole('tab', { name: 'Flight' }).click();
    if (wanted('desktop-flight')) await shot('desktop-flight', page);
    await page.getByRole('button', { name: 'Aircraft' }).click();
    await page.waitForTimeout(300);
    if (wanted('aircraft')) await shot('aircraft', page);
    await context.close();
  }

  // The two printed sheets, at their size on paper.
  for (const layout of ['classic', 'kneeboard']) {
    const name = layout === 'classic' ? 'print' : 'kneeboard';
    if (!wanted(name)) continue;
    const context = await newContext(PRINT, 2);
    // The sheet has no mark for forecast values, so wait for the answer itself.
    const forecast = context.waitForEvent('response', {
      predicate: (r) => r.url().startsWith(OPEN_METEO) && r.ok(),
      timeout: FORECAST_TIMEOUT,
    });
    const page = await open(context, '/print', { 'navlog.printLayout': layout });
    await forecast;
    await page.locator('.sheet').waitFor();
    await page.waitForTimeout(300);
    await shot(name, page.locator('.sheet'));
    await context.close();
  }

  // The phone: the map, the legs and the fuel tab side by side in one picture.
  if (wanted('phone')) {
    const context = await newContext(PHONE, 3, true);
    const page = await open(context, '');
    await mapIdle(page);
    await marker(page, 4).tap();
    // The attribution opens by itself on a fresh map and would cover a corner of the small screen.
    await page.locator('.maplibregl-ctrl-attrib-button').tap();
    await mapIdle(page);
    const views = [await page.screenshot()];
    await page.getByRole('navigation').getByRole('button', { name: 'Table' }).tap();
    await page.waitForTimeout(300);
    await forecastFetched(page);
    views.push(await page.screenshot());
    await page.getByRole('tab', { name: 'Fuel' }).tap();
    await page.waitForTimeout(300);
    views.push(await page.screenshot());
    // Lay the three out in a page of their own, on the dark background of the app.
    const strip = await context.newPage();
    await strip.setViewportSize({
      width: views.length * PHONE.width + (views.length - 1) * PHONE_GAP,
      height: PHONE.height,
    });
    await strip.setContent(
      `<body style="margin:0;background:#0b1017;display:flex;gap:${PHONE_GAP}px">${views
        .map(
          (png) =>
            `<img width="${PHONE.width}" height="${PHONE.height}" src="data:image/png;base64,${png.toString('base64')}">`,
        )
        .join('')}</body>`,
    );
    await shot('phone', strip);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
