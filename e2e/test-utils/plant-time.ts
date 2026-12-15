import type { Page } from '@playwright/test';
import { call } from './downtime-world';

/**
 * P1: the plant owns the time zone — every calendar is read in it, so an operational day that starts at 06:00 starts
 * at 06:00 plant time. The e2e worlds place their periods, plans and events on that instant, not on 06:00 UTC.
 */
export async function plantTimeZone(token: string, tenantId: string): Promise<string> {
  const plant = await call<{ timezone?: string }>(token, 'GET', `/v2/tenants/${tenantId}`);
  if (plant.status !== 200 || !plant.body.timezone) throw new Error(`plant time zone: ${plant.status} ${JSON.stringify(plant.body)}`);
  return plant.body.timezone;
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds (positive east of Greenwich). */
function offsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(instant));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wall = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'));
  return wall - Math.floor(instant / 1000) * 1000;
}

/** The UTC instant (ms) of the wall time `date`T`time` (YYYY-MM-DD, HH:mm) in `timeZone`. */
export function zonedInstant(date: string, time: string, timeZone: string): number {
  const asUtc = Date.parse(`${date}T${time}:00.000Z`);
  return asUtc - offsetMs(asUtc - offsetMs(asUtc, timeZone), timeZone);
}

/** The start of the plant's operational day `date` (06:00 plant time, the worlds' calendars). */
export async function plantDayStart(token: string, tenantId: string, date: string, time = '06:00'): Promise<number> {
  return zonedInstant(date, time, await plantTimeZone(token, tenantId));
}

/**
 * The plant time zone a signed-in page works in, from `GET /v2/plant-clock` with the page's own session and selected
 * plant (the event form no longer prints a "Plant clock (…)" hint, owner 13 Dec 2026).
 */
export async function pageTimeZone(page: Page): Promise<string> {
  const zone = await page.evaluate(async () => {
    const auth = JSON.parse(localStorage.getItem('proact_auth_state') ?? 'null') as { tokens?: { accessToken?: string }; user?: { id?: string } } | null;
    const selection = JSON.parse(localStorage.getItem(`proact.plantSelection.${auth?.user?.id ?? ''}`) ?? 'null') as { tenant?: { id?: string } } | null;
    const headers: Record<string, string> = { Authorization: `Bearer ${auth?.tokens?.accessToken ?? ''}` };
    if (selection?.tenant?.id) headers['X-Tenant-Id'] = selection.tenant.id;
    const response = await fetch('/api/v2/plant-clock', { headers });
    const body = (await response.json()) as { data?: { timeZone?: string }; timeZone?: string };
    return body.data?.timeZone ?? body.timeZone ?? null;
  });
  if (!zone) throw new Error('plant clock: no time zone');
  return zone;
}
