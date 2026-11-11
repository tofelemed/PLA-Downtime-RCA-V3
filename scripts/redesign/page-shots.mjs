#!/usr/bin/env node
/**
 * Per-page evidence for the page-by-page redesign: read-only screenshots of one page in named states, themes,
 * widths and roles, from a plan file. Every write request except sign-in / refresh is blocked; credentials only
 * from FORGE_BASE_URL, FORGE_PASSWORD and FORGE_USERS (comma list, first = the main user) at run time.
 *
 * Plan (JSON): { "path": "/pla-analytics", "widths": [1440], "themes": ["day", "night"], "roles": true,
 *                "states": [{ "name": "base" }, { "name": "details", "steps": [{ "click": { "text": "Details" } }] }] }
 * A step is one of: { click: { role, name } | { text } | { testId } | { css } }, { press: "Escape" },
 * { hover: { css } }, { wait: ms }. States run at the first width and theme; every width / theme gets "base".
 * Usage: node scripts/redesign/page-shots.mjs --plan <plan.json> --out <dir>
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : undefined; };
const BASE = process.env.FORGE_BASE_URL;
const PASSWORD = process.env.FORGE_PASSWORD;
const USERS = (process.env.FORGE_USERS ?? '').split(',').filter(Boolean);
const plan = JSON.parse(readFileSync(arg('plan'), 'utf8'));
const OUT = arg('out');
if (!BASE || !PASSWORD || USERS.length === 0 || !OUT) { console.error('Set FORGE_BASE_URL, FORGE_PASSWORD, FORGE_USERS and give --plan and --out.'); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const blocked = {};
const notes = {};
/** one sign-in per user, its session reused for every width and theme (the login endpoint is rate limited) */
const sessions = {};

async function open(browser, theme, width, user) {
  const context = await browser.newContext({ viewport: { width, height: 1024 }, deviceScaleFactor: 1, storageState: sessions[user] });
  await context.addInitScript((t) => { try { localStorage.setItem('proact.theme', t); } catch { /* blocked */ } }, theme);
  await context.route('**/*', (route) => {
    const req = route.request();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return route.continue();
    const path = new URL(req.url()).pathname;
    if (/\/api\/auth\/(login|refresh)$/.test(path)) return route.continue();
    const key = `${req.method()} ${path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g, ':id')}`;
    blocked[key] = (blocked[key] ?? 0) + 1;
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  await page.goto(`${BASE}${plan.path}`, { waitUntil: 'domcontentloaded' });
  if (!sessions[user]) {
    await page.locator('#email').waitFor({ timeout: 20000 });
    await page.fill('#email', user);
    await page.fill('#password', PASSWORD);
    await page.click('button[type="submit"]');
    // a timeout's call log would print the password field's value: report a plain message instead
    const signedIn = await page.locator('#password').waitFor({ state: 'detached', timeout: 30000 }).then(() => true, () => false);
    if (!signedIn) throw new Error(`Sign-in did not complete for ${user.split('@')[0]}`);
    sessions[user] = await context.storageState();
  }
  await settle(page);
  return { context, page };
}

async function settle(page) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => undefined);
  await page.waitForFunction(() => !document.querySelector('main .animate-pulse'), null, { timeout: 20000 }).catch(() => undefined);
  await page.mouse.move(0, 0); // no chart tooltip left open by the pointer
  await sleep(800);
}

function locate(page, target) {
  if (target.role) return page.getByRole(target.role, { name: target.name, exact: target.exact ?? false }).first();
  if (target.text) return page.getByText(target.text, { exact: target.exact ?? true }).first();
  if (target.testId) return page.getByTestId(target.testId).first();
  return page.locator(target.css).first();
}

async function run(page, steps = []) {
  for (const step of steps) {
    if (step.click) await locate(page, step.click).click();
    if (step.press) await page.keyboard.press(step.press);
    if (step.hover) await locate(page, step.hover).hover();
    if (step.wait) await sleep(step.wait);
    await sleep(400);
  }
}

const facts = (page) => page.evaluate(() => ({
  sidewaysScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  dataTheme: document.documentElement.getAttribute('data-theme'),
  h1: document.querySelector('main h1')?.textContent?.trim() ?? null,
}));

const browser = await chromium.launch();
const [mainUser, ...others] = USERS;
const widths = plan.widths ?? [1440];
const themes = plan.themes ?? ['day'];
for (const theme of themes) {
  for (const width of widths) {
    const first = theme === themes[0] && width === widths[0];
    for (const state of first ? plan.states ?? [{ name: 'base' }] : [{ name: 'base' }]) {
      const { context, page } = await open(browser, theme, width, mainUser);
      await run(page, state.steps);
      const name = `${state.name}-${width}-${theme}`;
      await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: state.fullPage ?? true });
      notes[name] = await facts(page);
      await context.close();
      await sleep(1200);
    }
  }
}
if (plan.roles) {
  for (const user of others) {
    const { context, page } = await open(browser, themes[0], widths[0], user);
    const name = `role-${user.split('@')[0]}`;
    await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: true });
    notes[name] = await facts(page);
    await context.close();
    await sleep(1200);
  }
}
await browser.close();
writeFileSync(join(OUT, 'notes.json'), JSON.stringify({ base: BASE, plan, blocked, notes }, null, 2));
console.log(JSON.stringify({ blocked, shots: Object.keys(notes).length, sideways: Object.entries(notes).filter(([, v]) => v.sidewaysScroll).map(([k]) => k) }, null, 1));
