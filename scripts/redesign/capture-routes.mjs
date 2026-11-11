#!/usr/bin/env node
/**
 * FORGE-UI-PRM-001: read-only route capture and shell measurement against a production build.
 *
 * - Credentials come only from FORGE_BASE_URL, FORGE_USER, FORGE_PASSWORD; nothing secret is written.
 * - Every non-GET request is aborted except sign-in and token refresh (the evidence run never writes).
 * - Paced well under the API limit (300 requests / 60 s): at least PACE_MS per route.
 * - A parameterised route (`/units/:unitId`) is resolved from the first matching link on its parent page;
 *   unresolved routes are reported, never guessed.
 *
 * Usage: node scripts/redesign/capture-routes.mjs --paths <file> --out <dir> [--theme light|dark]
 *        [--width 1440 --height 1024] [--measure] [--ids <json file: param → value, or route → url>] [--limit n]
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, arg, i, all) => {
    if (arg.startsWith('--')) pairs.push([arg.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true']);
    return pairs;
  }, []),
);
const BASE = process.env.FORGE_BASE_URL;
const USER = process.env.FORGE_USER;
const PASSWORD = process.env.FORGE_PASSWORD;
if (!BASE || !USER || !PASSWORD) {
  console.error('Set FORGE_BASE_URL, FORGE_USER and FORGE_PASSWORD in the environment.');
  process.exit(2);
}
const OUT = args.out ?? 'docs/theme/redesign/evidence/baseline';
const THEME = args.theme ?? 'light';
const WIDTH = Number(args.width ?? 1440);
const HEIGHT = Number(args.height ?? 1024);
const PACE_MS = Number(args.pace ?? 5000);
const LIMIT = Number(args.limit ?? Infinity);
const IDS = args.ids ? JSON.parse(readFileSync(args.ids, 'utf8')) : {};
const paths = readFileSync(args.paths, 'utf8').split(/\r?\n/).map((p) => p.trim()).filter(Boolean).slice(0, LIMIT);
mkdirSync(OUT, { recursive: true });

const ALLOWED_WRITES = [/\/api\/auth\/login$/, /\/api\/auth\/refresh$/];
const blocked = new Map();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const slug = (path) => (path.replace(/^\//, '').replace(/[/:*]+/g, '__').replace(/[^\w.-]/g, '-') || 'root');

async function signIn(page) {
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').waitFor({ timeout: 20000 });
  await page.fill('#email', USER);
  await page.fill('#password', PASSWORD);
  await page.click('button[type="submit"]');
  // the sign-in form renders inside <main> too: wait until it is gone, not for <main>
  await page.locator('#password').waitFor({ state: 'detached', timeout: 30000 });
  await settle(page);
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
  // loading skeletons (shadcn `animate-pulse`) clear before the capture; a page that pulses for good costs the timeout only
  await page.waitForFunction(() => !document.querySelector('main .animate-pulse'), null, { timeout: 8000 }).catch(() => undefined);
  await sleep(900);
}

/**
 * Param route → concrete path: an --ids entry keyed by the whole route wins (two routes can share a param
 * name), then --ids by param name, else the first matching link on the parent page.
 */
async function resolve(page, path) {
  if (IDS[path]) return { url: IDS[path], via: 'ids' };
  if (!path.includes(':')) return { url: path.replace(/\/\*$/, '') };
  let filled = path.replace(/\/\*$/, '').replace(/:(\w+)/g, (m, name) => IDS[name] ?? m);
  if (!filled.includes(':')) return { url: filled };
  const parent = path.split('/:')[0] || '/';
  await page.goto(`${BASE}${parent}`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  // a parameter never matches a literal sibling route segment such as /units/new or /plans/x/edit
  const pattern = '^' + filled.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:\w+/g, '(?!new(?:/|$)|edit(?:/|$))[^/?#]+') + '(?:[?#].*)?$';
  const href = await page.evaluate((source) => {
    const re = new RegExp(source);
    const link = [...document.querySelectorAll('a[href]')].map((a) => new URL(a.getAttribute('href'), location.origin).pathname).find((p) => re.test(p));
    return link ?? null;
  }, pattern);
  return href ? { url: href, via: parent } : { url: null, reason: `no link matching ${filled} on ${parent}` };
}

async function measure(page) {
  return page.evaluate(() => {
    const box = (el) => (el ? Math.round(el.getBoundingClientRect().height * 10) / 10 : null);
    const width = (el) => (el ? Math.round(el.getBoundingClientRect().width * 10) / 10 : null);
    const css = (el, props) => (el ? Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])) : null);
    const visible = (sel) => [...document.querySelectorAll(sel)].find((el) => el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden');
    const aside = visible('aside') ?? visible('[role="complementary"]');
    const header = visible('header');
    const main = visible('main');
    const th = visible('thead th');
    const row = visible('tbody tr');
    const input = visible('input:not([type=checkbox]):not([type=radio]):not([type=hidden])');
    const button = visible('main button');
    const card = visible('main .rounded-lg.border') ?? visible('main [class*="rounded-xl"][class*="border"]');
    const title = visible('main h1');
    return {
      rootFontSize: getComputedStyle(document.documentElement).fontSize,
      bodyFont: getComputedStyle(document.body).fontFamily,
      htmlClass: document.documentElement.className,
      htmlDataTheme: document.documentElement.getAttribute('data-theme'),
      sidebarWidth: width(aside),
      headerHeight: box(header),
      // content padding as the page title's offset inside <main> (wrapper elements carry the padding, not <main>)
      contentOffset: main && title ? {
        left: Math.round(title.getBoundingClientRect().left - main.getBoundingClientRect().left),
        top: Math.round(title.getBoundingClientRect().top - main.getBoundingClientRect().top),
      } : null,
      pageTitle: title ? { height: box(title), ...css(title, ['fontSize', 'fontWeight', 'color']) } : null,
      tableHeader: th ? { height: box(th), ...css(th, ['backgroundColor', 'color', 'fontSize', 'textTransform']) } : null,
      tableRowHeight: box(row),
      input: input ? { height: box(input), ...css(input, ['borderRadius', 'borderColor', 'backgroundColor', 'fontSize']) } : null,
      button: button ? { height: box(button), ...css(button, ['borderRadius', 'backgroundColor', 'color', 'fontSize']) } : null,
      card: card ? css(card, ['borderRadius', 'borderColor', 'backgroundColor', 'padding']) : null,
      pageBackground: getComputedStyle(document.body).backgroundColor,
    };
  });
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
await context.addInitScript((theme) => {
  try { window.localStorage.setItem('proact.theme', theme); } catch { /* storage blocked */ }
}, THEME);
await context.route('**/*', (route) => {
  const request = route.request();
  if (request.method() === 'GET' || request.method() === 'HEAD' || request.method() === 'OPTIONS') return route.continue();
  const path = new URL(request.url()).pathname;
  if (ALLOWED_WRITES.some((re) => re.test(path))) return route.continue();
  const key = `${request.method()} ${path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g, ':id')}`;
  blocked.set(key, (blocked.get(key) ?? 0) + 1);
  return route.abort('blockedbyclient');
});
const page = await context.newPage();
await signIn(page);

/** Expanded sidebar width, then back to the rail (the toggle is client-side; any write it tried is blocked). */
async function probeSidebar(page) {
  const expand = page.getByRole('button', { name: 'Expand sidebar' });
  if (!(await expand.isVisible().catch(() => false))) return null;
  await expand.click();
  await sleep(600);
  const width = await page.evaluate(() => {
    const aside = document.querySelector('aside') ?? document.querySelector('[role="complementary"]');
    return aside ? Math.round(aside.getBoundingClientRect().width * 10) / 10 : null;
  });
  await page.getByRole('button', { name: 'Collapse sidebar' }).click().catch(() => undefined);
  await sleep(400);
  return width;
}

let sidebarProbed = false;
const results = [];
for (const path of paths) {
  const started = Date.now();
  const entry = { path };
  try {
    const target = await resolve(page, path);
    if (!target.url) {
      Object.assign(entry, { captured: false, reason: target.reason });
    } else {
      await page.goto(`${BASE}${target.url}`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      const file = `${slug(path)}.png`;
      await page.screenshot({ path: join(OUT, file) });
      const finalPath = new URL(page.url()).pathname;
      const notFound = await page.getByText(/page not found|404/i).first().isVisible().catch(() => false);
      const signInShown = await page.locator('#password').isVisible().catch(() => false);
      Object.assign(entry, { captured: true, url: target.url, via: target.via, finalPath, redirected: finalPath !== target.url, notFound, signInShown, file });
      if (args.measure === 'true') entry.measure = await measure(page);
      if (args.measure === 'true' && !sidebarProbed) {
        sidebarProbed = true;
        entry.sidebarExpanded = await probeSidebar(page);
      }
    }
  } catch (error) {
    Object.assign(entry, { captured: false, reason: String(error).slice(0, 200) });
  }
  results.push(entry);
  console.log(`${entry.captured ? 'ok  ' : 'skip'} ${path}${entry.reason ? `  (${entry.reason})` : ''}`);
  const spent = Date.now() - started;
  if (spent < PACE_MS) await sleep(PACE_MS - spent);
}

await browser.close();
const summary = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  theme: THEME,
  viewport: `${WIDTH}x${HEIGHT}`,
  routes: results.length,
  captured: results.filter((r) => r.captured).length,
  blockedWrites: Object.fromEntries(blocked),
  results,
};
writeFileSync(join(OUT, 'capture.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ routes: summary.routes, captured: summary.captured, blockedWrites: summary.blockedWrites }, null, 1));
