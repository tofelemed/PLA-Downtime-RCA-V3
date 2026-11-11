#!/usr/bin/env node
/**
 * FORGE page 0: read-only extraction of the sidebar's rail icons (SVG) and names, for the HTML sample.
 * The rail shows one PLA and one Downtime item (the current page's), so each analysis page is visited once.
 * Credentials from FORGE_BASE_URL, FORGE_USER, FORGE_PASSWORD at run time. Writes JSON to the given file.
 * Usage: node scripts/redesign/extract-nav.mjs <out.json>
 */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

const { FORGE_BASE_URL: BASE, FORGE_USER: USER, FORGE_PASSWORD: PASSWORD } = process.env;
const OUT = process.argv[2];
if (!BASE || !USER || !PASSWORD || !OUT) { console.error('Set FORGE_BASE_URL, FORGE_USER, FORGE_PASSWORD and give an output file.'); process.exit(2); }
const ANALYSIS = ['/pla-analytics', '/pla-analytics/statement', '/pla-analytics/losses', '/pla-analytics/trends', '/pla-analytics/oee',
  '/pla-analytics/reconciliation', '/pla-analytics/valuation', '/pla-analytics/capacity-gap',
  '/downtime', '/downtime/stops', '/downtime/causes', '/downtime/trends', '/downtime/reliability'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1024 } });
await context.route('**/*', (route) => {
  const req = route.request();
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method()) || /\/api\/auth\/(login|refresh)$/.test(new URL(req.url()).pathname)) return route.continue();
  return route.abort('blockedbyclient');
});
const page = await context.newPage();
await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
await page.locator('#email').waitFor({ timeout: 20000 });
await page.fill('#email', USER);
await page.fill('#password', PASSWORD);
await page.click('button[type="submit"]');
await page.locator('#password').waitFor({ state: 'detached', timeout: 30000 });
await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);

const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
if (await collapse.isVisible().catch(() => false)) await collapse.click();
const readRail = () => page.evaluate(() => [...document.querySelectorAll('nav[aria-label="Main menu"] li > ul')].map((ul) => ({
  section: ul.getAttribute('aria-label'),
  items: [...ul.querySelectorAll('a')].map((a) => {
    const svg = a.querySelector('svg')?.cloneNode(true);
    svg?.removeAttribute('class');
    return { name: a.getAttribute('aria-label'), href: a.getAttribute('href'), svg: svg?.outerHTML ?? null };
  }),
})));

const icons = {};
const rail = await readRail();
for (const group of rail) for (const item of group.items) icons[item.href.split('?')[0]] = item;
for (const path of ANALYSIS) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
  for (const group of await readRail()) for (const item of group.items) icons[item.href.split('?')[0]] = item;
  await sleep(1200);
}
await browser.close();
writeFileSync(OUT, JSON.stringify({ sections: rail.map((g) => g.section), icons }, null, 2));
console.log(`${Object.keys(icons).length} icons written to ${OUT}`);
