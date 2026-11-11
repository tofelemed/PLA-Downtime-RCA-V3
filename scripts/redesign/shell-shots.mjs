// Page 0 (shell) "before" evidence: read-only screenshots and measurements of the header and sidebar.
// Credentials from FORGE_BASE_URL, FORGE_PASSWORD and FORGE_USERS (comma list, first = admin) at run time only.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.FORGE_BASE_URL;
const PASSWORD = process.env.FORGE_PASSWORD;
const USERS = (process.env.FORGE_USERS ?? '').split(',').filter(Boolean);
const OUT = process.argv[2];
if (!BASE || !PASSWORD || USERS.length === 0 || !OUT) { console.error('missing env or out dir'); process.exit(2); }
mkdirSync(join(OUT, 'roles'), { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const blocked = {};
const notes = {};

async function newPage(browser, theme, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  await context.addInitScript((t) => { try { localStorage.setItem('proact.theme', t); } catch { /* blocked */ } }, theme);
  await context.route('**/*', (route) => {
    const req = route.request();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return route.continue();
    const path = new URL(req.url()).pathname;
    if (/\/api\/auth\/(login|refresh)$/.test(path)) return route.continue();
    blocked[`${req.method()} ${path}`] = (blocked[`${req.method()} ${path}`] ?? 0) + 1;
    return route.abort('blockedbyclient');
  });
  return { context, page: await context.newPage() };
}

async function signIn(page, user) {
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.locator('#email').waitFor({ timeout: 20000 });
  await page.fill('#email', user);
  await page.fill('#password', PASSWORD);
  await page.click('button[type="submit"]');
  // a timeout's call log would print the password field's value: report a plain message instead
  const done = await page.locator('#password').waitFor({ state: 'detached', timeout: 30000 }).then(() => true, () => false);
  if (!done) throw new Error(`Sign-in did not complete for ${user.split('@')[0]} (the sign-in form is still shown)`);
  await settle(page);
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
  await page.getByRole('button', { name: /^Plant: / }).waitFor({ timeout: 20000 }).catch(() => undefined);
  await page.waitForFunction(() => !document.querySelector('.animate-pulse'), null, { timeout: 20000 }).catch(() => undefined);
  await sleep(700);
}

/** Popovers fetch on open: wait until no "Loading…" text is left inside the open popover. */
async function settleOverlay(page) {
  await page.waitForFunction(() => {
    const pop = document.querySelector('[data-radix-popper-content-wrapper]');
    return pop && !/Loading/i.test(pop.textContent ?? '');
  }, null, { timeout: 20000 }).catch(() => undefined);
  await sleep(400);
}

const shot = (page, name) => page.screenshot({ path: join(OUT, `${name}.png`) });
const expand = async (page) => { const b = page.getByRole('button', { name: 'Expand sidebar' }); if (await b.isVisible().catch(() => false)) { await b.click(); await sleep(500); } };
const collapse = async (page) => { const b = page.getByRole('button', { name: 'Collapse sidebar' }); if (await b.isVisible().catch(() => false)) { await b.click(); await sleep(500); } };
async function openAllSections(page) {
  const closed = page.locator('nav[aria-label="Main menu"] button[aria-expanded="false"]');
  for (let i = 0; i < 12 && (await closed.count()) > 0; i += 1) { await closed.first().click(); await sleep(150); }
  await sleep(300);
}

async function measure(page) {
  return page.evaluate(() => {
    const rect = (el) => (el ? (({ x, y, width, height }) => ({ x: Math.round(x), y: Math.round(y), w: Math.round(width), h: Math.round(height) }))(el.getBoundingClientRect()) : null);
    const list = document.querySelector('nav[aria-label="Main menu"] > ul');
    const toggle = [...document.querySelectorAll('button')].find((b) => /^(Expand|Collapse) sidebar$/.test(b.getAttribute('aria-label') ?? ''));
    return {
      viewport: `${innerWidth}x${innerHeight}`,
      header: rect(document.querySelector('header')),
      aside: rect(document.querySelector('aside')),
      menuList: list ? { ...rect(list), scrollHeight: list.scrollHeight, clientHeight: list.clientHeight, scrolls: list.scrollHeight > list.clientHeight } : null,
      toggle: rect(toggle),
      toggleInViewport: toggle ? toggle.getBoundingClientRect().bottom <= innerHeight : null,
      sidewaysScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      headerText: document.querySelector('header')?.innerText.replace(/\s+/g, ' ').trim(),
      htmlClass: document.documentElement.className,
      dataTheme: document.documentElement.getAttribute('data-theme'),
      colours: (() => {
        const cs = (el, props) => (el ? Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])) : null);
        const active = document.querySelector('nav[aria-label="Main menu"] a[aria-current="page"]');
        return {
          page: cs(document.querySelector('main')?.parentElement?.parentElement, ['backgroundColor']),
          header: cs(document.querySelector('header'), ['backgroundColor', 'borderBottomColor']),
          aside: cs(document.querySelector('aside'), ['backgroundColor', 'borderRightColor']),
          activeLink: cs(active, ['backgroundColor', 'color', 'fontWeight']),
          activeBar: active ? getComputedStyle(active, '::before').backgroundColor : null,
          brandTile: cs(document.querySelector('[data-testid="brand-mark"]'), ['backgroundColor', 'color']),
          themeColorMeta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
        };
      })(),
    };
  });
}

/** Keyboard focus on the first menu link: the design-system outline (2 px, 3 px gap, focus token) and no ring. */
async function focusProbe(page) {
  await page.keyboard.press('Tab');
  return page.evaluate(() => {
    const link = document.querySelector('nav[aria-label="Main menu"] a');
    link?.focus();
    const s = link ? getComputedStyle(link) : null;
    return s ? { focusVisible: link.matches(':focus-visible'), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineOffset: s.outlineOffset, outlineColor: s.outlineColor, boxShadow: s.boxShadow } : null;
  });
}

const browser = await chromium.launch();
const admin = USERS[0];

// 1440 day: rail, expanded, every section open, plant selector, notifications
{
  const { context, page } = await newPage(browser, 'light', 1440, 1024);
  await signIn(page, admin);
  await shot(page, 's01-1440-day-rail'); notes.s01 = await measure(page);
  await expand(page); await shot(page, 's02-1440-day-expanded'); notes.s02 = await measure(page);
  await openAllSections(page); await shot(page, 's03-1440-day-expanded-all-sections'); notes.s03 = await measure(page);
  notes.focus = await focusProbe(page);
  await page.getByRole('button', { name: /^Plant: / }).click(); await settleOverlay(page); await shot(page, 's04-1440-plant-selector');
  await page.keyboard.press('Escape'); await sleep(300);
  await page.getByTestId('notification-bell').click(); await settleOverlay(page); await shot(page, 's05-1440-notifications');
  await page.keyboard.press('Escape'); await sleep(300);
  // short screen: does the menu scroll, is the toggle still reachable?
  await page.setViewportSize({ width: 1440, height: 640 }); await sleep(500);
  await shot(page, 's06-1440x640-expanded-top'); notes.s06 = await measure(page);
  await page.locator('nav[aria-label="Main menu"] > ul').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await sleep(300);
  await shot(page, 's07-1440x640-expanded-scrolled'); notes.s07 = await measure(page);
  await collapse(page); await shot(page, 's08-1440x640-rail'); notes.s08 = await measure(page);
  await context.close();
}
// 1440 night: expanded and rail
{
  const { context, page } = await newPage(browser, 'dark', 1440, 1024);
  await signIn(page, admin);
  await expand(page); await shot(page, 's09-1440-night-expanded'); notes.s09 = await measure(page);
  await collapse(page); await shot(page, 's10-1440-night-rail'); notes.s10 = await measure(page);
  await context.close();
}
// narrower widths, both themes: header and drawer. The stored values are the old names on purpose: the
// pre-paint script must rewrite them (light → day, dark → night).
for (const [theme, label] of [['light', 'day'], ['dark', 'night']]) {
  for (const [w, h] of [[1000, 800], [768, 1024], [390, 844]]) {
    const { context, page } = await newPage(browser, theme, w, h);
    await signIn(page, admin);
    await shot(page, `s11-${w}-${label}`); notes[`w${w}-${label}`] = await measure(page);
    const menu = page.getByRole('button', { name: 'Open navigation' });
    if (await menu.isVisible().catch(() => false)) { await menu.click(); await sleep(600); await shot(page, `s12-${w}-${label}-drawer`); }
    await context.close();
  }
}
// sidebar per role, 1440 day, expanded with every section open
for (const user of USERS) {
  const { context, page } = await newPage(browser, 'light', 1440, 1024);
  await signIn(page, user);
  await expand(page); await openAllSections(page);
  const name = user.split('@')[0];
  await page.screenshot({ path: join(OUT, 'roles', `${name}.png`), fullPage: true });
  notes[`role-${name}`] = await page.evaluate(() => [...document.querySelectorAll('nav[aria-label="Main menu"] a')].map((a) => a.textContent.trim()));
  await context.close();
  await sleep(1500);
}
await browser.close();
writeFileSync(join(OUT, 'notes.json'), JSON.stringify({ base: BASE, blocked, notes }, null, 2));
console.log(JSON.stringify({ blocked, focus: notes.focus, s02: notes.s02?.colours, s09: notes.s09?.colours, s08toggle: notes.s08?.toggleInViewport }, null, 1));
