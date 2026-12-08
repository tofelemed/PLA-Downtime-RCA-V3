import { test, expect, type Locator, type Page } from '@playwright/test';
import { loginViaUI } from './test-utils/auth-helpers';

/**
 * Downtime over MQTT on the main Marun HDPE plant: Extruder1 receives its stops from the OT gateway on
 * `proact/marun/hdpe/downtime` (gateway contract 1.0). Read-only journey over the production day 28 Oct 2026 (06:00 →
 * 06:00 plant time +03:30, UTC 2026-10-28T02:30Z → 2026-10-29T02:30Z) that `scripts/marun-train/seed-journey-days.ts`
 * built on 8 Dec: an open stop closed by OT revision 2, an unknown reason coded by the operator and kept through a
 * revision, a merge, a split of a quarantined Pelletizer stop bound to Extruder1 by a unit alias and replayed, the
 * feed counters, the review item of a later OT re-code, and the certified 29 Oct accounting. Every
 * mutating request is aborted in the browser. `E2E_BASE_URL` points the browser at another frontend (the default
 * is the Playwright config's). Skips when the plant password (`MARUN_E2E_PASSWORD`) is not set or the API is unreachable.
 */
const PASSWORD = process.env.MARUN_E2E_PASSWORD ?? '';
const API = process.env.VITE_API_BASE_URL || 'http://localhost:4004/api';
const BASE_URL = process.env.E2E_BASE_URL;
const user = (name: string) => `${name}@hdpe-train.mpc`;

test.describe.configure({ mode: 'serial', timeout: 120_000 });
test.skip(!PASSWORD, 'Set MARUN_E2E_PASSWORD to run the downtime-over-MQTT journey on the Marun HDPE plant.');
if (BASE_URL) test.use({ baseURL: BASE_URL });

const EXTRUDER1 = 'da0560f4-2916-450d-9d30-4012e86fa17e';
const CONNECTION = '944ef5ba-324c-427b-8c7f-6915e066304d';
const OPEN_STOP = '4a68da08-ff0b-41f5-998c-4801249fd583';
const OPEN_STOP_LINK = 'Open Downtime on HDPE Extruder 1, starting 28 Oct 19:05';
const DAY_WINDOW = 'from=2026-10-28T02:30:00.000Z&to=2026-10-29T02:30:00.000Z&window=custom';
const MERGED = 'c1bee8e4-1c76-4357-ae2a-659819c7132a';
const PERIOD_PAGE = '/plans/274b143e-d004-45d9-96cc-5ea20c8493a2/periods/c1adfd56-08f3-4002-9734-b697909d7bc3';
const UNIT_QUARANTINE = '48fe4dfc-3a72-4777-9329-1dee10324a2e';
const CODE_QUARANTINE = 'cf4b271e-3da6-4686-aa0a-85409940a214';

/** The 29 Oct statement certified at revision 2; the 28 Oct stops must not move it. */
const OWNER_DAY: Record<string, string> = { planned: '240', actual: '208', shortfall: '32', grossAttributed: '32', netAccounted: '32', unaccounted: '0' };

async function expectStatement(statement: Locator, figures: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(figures)) {
    await expect(statement.locator(`[data-testid="statement-row"][data-key="${key}"]`)).toHaveAttribute('data-value', value);
  }
}

let blocked: string[] = [];
let reachable = false;

interface Session {
  token: string;
  tenantId: string;
}

interface StopView {
  source: string;
  isOpen: boolean;
  startTime: string;
  endTime: string | null;
  durationSeconds: number | null;
  status: string;
  description: string | null;
  reasonCodeId: string | null;
  unitId: string;
  supersededByEventId: string | null;
  classification: { physicalType: string };
  verification: { verifiedBy: string | null };
  accountingPeriod: { localDate: string } | null;
}

interface ExceptionView {
  id: string;
  state: string;
  errorCode: string;
}

interface JobView {
  state: string;
  scope: { mode?: string; profile?: string };
  health: { counters: Record<string, number>; parkedReason?: string | null };
}

async function apiSession(name: string): Promise<Session> {
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user(name), password: PASSWORD }),
  });
  expect(response.ok, `login ${name}`).toBe(true);
  const body = (await response.json()) as { access_token: string; user: { tenantId: string } };
  return { token: body.access_token, tenantId: body.user.tenantId };
}

async function getJson<T>(session: Session, path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${session.token}`, 'X-Tenant-Id': session.tenantId },
  });
  expect(response.status, path).toBe(200);
  return (await response.json()) as T;
}

const stop = (session: Session, id: string) => getJson<StopView>(session, `/v2/production-events/${id}`);

async function signInReadOnly(page: Page, name: string): Promise<void> {
  blocked = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method()) || /\/auth\/(login|refresh)$/.test(request.url())) return route.continue();
    blocked.push(`${request.method()} ${new URL(request.url()).pathname}`);
    return route.abort();
  });
  await loginViaUI(page, user(name), PASSWORD);
}

test.beforeAll(async () => {
  try {
    reachable = (await fetch(`${API}/health`)).ok;
  } catch {
    reachable = false;
  }
  test.skip(!reachable, 'The API is not reachable.');
});

test.afterEach(() => {
  expect(blocked, 'no page may write to the server on render').toEqual([]);
});

test.describe('Downtime over MQTT on Marun HDPE (28 Oct 2026)', () => {
  test('operator: the stop that came in open is closed by OT revision 2, coded MECH-GEARBOX and verified', async ({ page }) => {
    const event = await stop(await apiSession('omid'), OPEN_STOP);
    expect(event).toMatchObject({ source: 'MQTT', isOpen: false, startTime: '2026-10-28T15:35:00.000Z', endTime: '2026-10-28T16:10:00.000Z' });
    expect(event).toMatchObject({ durationSeconds: 2100, status: 'Coded', classification: { physicalType: 'downtime' } });
    expect(event.verification.verifiedBy).not.toBeNull();
    expect(event.accountingPeriod?.localDate).toBe('2026-10-28');

    await signInReadOnly(page, 'omid');
    await page.goto(`/events?${DAY_WINDOW}`);
    await expect(page.getByRole('link', { name: OPEN_STOP_LINK })).toBeVisible({ timeout: 60_000 });
    // The closed stop is not among the current stops (other units of the plant may still have open stops).
    await expect(page.getByRole('region', { name: 'Current stops' }).locator(`a[href="/events/${OPEN_STOP}"]`)).toHaveCount(0);

    await page.goto(`/events/${OPEN_STOP}`);
    await expect(page.getByText('Verified by').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('MECH-GEARBOX · Gearbox failure').first()).toBeVisible();
    await expect(page.getByText('35 min').first()).toBeVisible();
    // OT revision 3 re-coded the stop ELEC-TRIP: the coding stayed, one review item is open.
    // page 30: the open conflict count is the state strip's link; the view link is plain
    await expect(page.getByRole('link', { name: '1 source conflict to decide' })).toBeVisible();
  });

  test('operator: OT revision 3 with another reason opened one dismiss-only review item and changed no coding', async ({ page }) => {
    const omid = await apiSession('omid');
    const history = await getJson<{ reviewItems: Array<{ kind: string; field: string | null; state: string }> }>(omid, `/v2/production-events/${OPEN_STOP}/revisions`);
    const items = history.reviewItems.filter((item) => item.kind === 'source_reason_changed');
    expect(items).toEqual([{ kind: 'source_reason_changed', field: 'reason', state: 'open' }].map((item) => expect.objectContaining(item)));

    await signInReadOnly(page, 'omid');
    await page.goto(`/events/${OPEN_STOP}`);
    await page.getByRole('navigation', { name: 'Event details' }).getByRole('link', { name: 'Source conflicts' }).click();
    await expect(page.getByText('Source now reports a different reason').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Dismiss' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Accept the source value' })).toHaveCount(0);
    await expect(page.getByText('MECH-GEARBOX · Gearbox failure').first()).toBeVisible();
  });

  test('operator: the unknown reason SCREEN-CHANGE coded GRADE-CHANGE survives OT revision 2', async ({ page }) => {
    const id = 'e4001baf-12d6-4c27-9577-220a4bc643fd';
    const event = await stop(await apiSession('omid'), id);
    expect(event.reasonCodeId).not.toBeNull();
    expect(event).toMatchObject({ endTime: '2026-10-28T13:45:00.000Z', description: 'Screen pack change, end corrected by OT', status: 'Coded' });

    await signInReadOnly(page, 'omid');
    await page.goto(`/events/${id}`);
    await expect(page.getByText('GRADE-CHANGE · Grade change').first()).toBeVisible({ timeout: 60_000 });
  });

  test('engineer: the 18:00 and 18:05 stops merged into one 10 min stop; the later revision landed on the superseded original', async () => {
    const leila = await apiSession('leila');
    const first = await stop(leila, '4e766708-1a4d-4328-902b-297204665761');
    const second = await stop(leila, 'fffa68c5-46a2-4eb5-86e5-2e0f9a3be990');
    const merged = await stop(leila, MERGED);
    expect(first.supersededByEventId).toBe(MERGED);
    expect(second.supersededByEventId).toBe(MERGED);
    expect(first.endTime, 'OT revision 2 (end 14:36) lands on the superseded original').toBe('2026-10-28T14:36:00.000Z');
    expect(merged).toMatchObject({ startTime: '2026-10-28T14:30:00.000Z', endTime: '2026-10-28T14:40:00.000Z', durationSeconds: 600 });
  });

  test('engineer: the replayed Pelletizer stop was split into 13:00-13:08 and 13:08-13:15 on Extruder1, both ELEC-TRIP', async () => {
    const leila = await apiSession('leila');
    const original = await stop(leila, '3aad15fe-beab-4703-925c-7beea520e14b');
    const head = await stop(leila, '716db9b3-5d23-4b33-8eee-9af3a0998d7b');
    const tail = await stop(leila, '344eb624-1824-49f9-bb9b-1423c0dacf40');
    expect(head).toMatchObject({ startTime: '2026-10-28T13:00:00.000Z', endTime: '2026-10-28T13:08:00.000Z', unitId: EXTRUDER1 });
    expect(tail).toMatchObject({ startTime: '2026-10-28T13:08:00.000Z', endTime: '2026-10-28T13:15:00.000Z', unitId: EXTRUDER1 });
    expect(head.reasonCodeId).not.toBeNull();
    expect(tail.reasonCodeId, 'both parts keep the reason of the original (ELEC-TRIP)').toBe(head.reasonCodeId);
    expect(original.reasonCodeId).toBe(head.reasonCodeId);
  });

  test('admin: the quarantine holds the unknown unit and the coded unknown reason, both resolved (a unit alias on the gateway connection bound the unit)', async ({ page }) => {
    const admin = await apiSession('admin');
    const unit = await getJson<ExceptionView>(admin, `/v2/ingestion-exceptions/${UNIT_QUARANTINE}`);
    const code = await getJson<ExceptionView>(admin, `/v2/ingestion-exceptions/${CODE_QUARANTINE}`);
    expect(unit).toMatchObject({ state: 'resolved', errorCode: 'unknown_unit' });
    expect(code).toMatchObject({ state: 'resolved', errorCode: 'unknown_code' });
    const list = await getJson<{ items: ExceptionView[] }>(admin, `/v2/ingestion-exceptions?connectionId=${CONNECTION}&state=resolved&limit=200`);
    expect(list.items.map((item) => item.id)).toEqual(expect.arrayContaining([UNIT_QUARANTINE, CODE_QUARANTINE]));

    await signInReadOnly(page, 'admin');
    await page.goto('/connectivity?tab=quarantine&state=any');
    await expect(page.getByRole('link', { name: /Unknown reason \/ cost code/ }).first()).toBeVisible({ timeout: 60_000 });
    await page.goto(`/connectivity/quarantine/${UNIT_QUARANTINE}`);
    await expect(page.getByText('Resolved').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Pelletizer1').first()).toBeVisible();
  });

  test('admin: the gateway subscribe job reports every counter and is connected', async ({ page }) => {
    const admin = await apiSession('admin');
    const jobs = await getJson<{ items: JobView[] }>(admin, `/v2/ingestion-jobs?connectionId=${CONNECTION}&limit=100`);
    const job = jobs.items.find((item) => item.scope.mode === 'subscribe' && item.state !== 'stopped');
    expect(job, 'the gateway connection has a running subscribe job').toBeTruthy();
    // The counters restart with the worker, so the spec pins their shape and the subscription, not the run's totals.
    for (const key of ['received', 'accepted', 'duplicate', 'stale', 'conflict', 'quarantined', 'quarantined_open', 'parked']) {
      expect(job!.health.counters[key], key).toBeGreaterThanOrEqual(0);
    }
    expect(job!.scope).toMatchObject({ profile: 'gateway' });
    expect(job!.health.parkedReason ?? null).toBeNull();

    await signInReadOnly(page, 'admin');
    await page.goto(`/connectivity/connections/${CONNECTION}`);
    await expect(page.getByTestId('mqtt-status-badge').first()).toHaveText(/Connected/, { timeout: 60_000 });
    await expect(page.getByText('Parked: message profile no longer supported')).toHaveCount(0);
  });

  test('manager: the 29 Oct accounting is certified at 240 / 208 / 32 / 0 and the period shows the stops cross-check', async ({ page }) => {
    const reza = await apiSession('reza');
    const day = await getJson<{ accounting: { statement: Record<string, string> } }>(reza, `/v2/production-days/${EXTRUDER1}/2026-10-29`);
    expect(day.accounting.statement).toMatchObject({ planned: '240', actual: '208', shortfall: '32', unaccounted: '0' });

    await signInReadOnly(page, 'reza');
    await page.goto(PERIOD_PAGE);
    await expect(page.getByText('Stops cross-check:').first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('41.53').first()).toBeVisible();
    const statement = page.getByTestId('loss-statement');
    await expect(statement).toBeVisible({ timeout: 60_000 });
    await expectStatement(statement, OWNER_DAY);
  });

  test('accountant: the verified stop is read-only (no Edit / code, Split or Verify coding)', async ({ page }) => {
    await signInReadOnly(page, 'sara');
    await page.goto(`/events/${OPEN_STOP}`);
    await expect(page.getByText('Verified by').first()).toBeVisible({ timeout: 60_000 });
    for (const name of ['Edit / code', 'Split', 'Verify coding']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    }
  });

  test('engineer: Stops & timeline over the 28 Oct production day lists the MQTT stop of 19:05', async ({ page }) => {
    await signInReadOnly(page, 'leila');
    await page.goto('/downtime/stops?from=2026-10-28T02:30:00.000Z&to=2026-10-29T02:30:00.000Z&window=dates');
    await expect(page.getByRole('link', { name: 'Open stop on HDPE Extruder 1, starting 28 Oct 19:05' }).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('MQTT').first()).toBeVisible();
  });
});
