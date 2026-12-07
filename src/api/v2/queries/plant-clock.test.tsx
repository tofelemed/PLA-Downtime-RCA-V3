import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { hdpeClockView } from '@/test/plant-clock-view';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = { tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { usePlantClock, usePlantDayRange } = await import('./plant-clock');
const { usePlantTimezone } = await import('@/features/ux-kit/use-plant-timezone');

const RANGE = {
  start: '2026-11-01T02:30:00.000Z',
  end: '2026-11-15T02:30:00.000Z',
  fromDate: '2026-11-01',
  toDate: '2026-11-14',
  days: [{ date: '2026-11-01', start: '2026-11-01T02:30:00.000Z', end: '2026-11-02T02:30:00.000Z' }],
};

describe('usePlantClock / usePlantDayRange (1.8a)', () => {
  let calls: V2Call[];
  const answers = new Map<string, unknown>();
  const serve = (path: string, body: unknown) => answers.set(`/api${path}`, body);
  const lastRequest = () => calls[calls.length - 1].url;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
  );

  // Only Date is faked: fully fake timers stall TanStack Query and waitFor (B-1.8a a).
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    answers.clear();
    calls = stubV2Fetch((call) => (answers.has(call.url.pathname) ? jsonResponse(200, answers.get(call.url.pathname)) : undefined));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('today is the server production day: 04:00 Tehran on 3 Nov shows 2 Nov whatever the browser clock says', async () => {
    vi.setSystemTime(new Date('2026-11-03T00:30:00Z'));
    serve('/v2/plant-clock', hdpeClockView({ operationalDate: '2026-11-02', dayStart: '06:00', weekStart: 'saturday', weekendDays: [4, 5], calendarSystem: 'persian', monthKey: '1405-08' }));
    const { result } = renderHook(() => usePlantClock(), { wrapper });
    await waitFor(() => expect(result.current.clock?.operationalDate).toBe('2026-11-02'));
    expect(result.current.loading).toBe(false);
    expect(lastRequest().search).toBe('');
  });

  it('a 1–14 Nov pick asks the server for the window and returns its bounds', async () => {
    serve('/v2/plant-clock', hdpeClockView({ range: RANGE }));
    const { result } = renderHook(() => usePlantDayRange('2026-11-01', '2026-11-14'), { wrapper });
    await waitFor(() => expect(result.current.range).toMatchObject({ start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' }));
    expect(lastRequest().search).toBe('?fromDate=2026-11-01&toDate=2026-11-14');
  });

  it('a range waits for both dates: no request and not loading', () => {
    const { result } = renderHook(() => usePlantDayRange('2026-11-01', null), { wrapper });
    expect(result.current).toEqual({ range: null, loading: false, error: null });
    expect(calls).toHaveLength(0);
  });

  it("the display zone is the plant clock's; a clock refused for a missing zone is the labelled UTC fallback", async () => {
    serve('/v2/plant-clock', hdpeClockView());
    const plant = renderHook(() => usePlantTimezone(), { wrapper });
    // while the clock loads no zone is claimed as the plant's (1.9 review fix 10)
    expect(plant.result.current).toMatchObject({ source: 'loading', loading: true });
    await waitFor(() => expect(plant.result.current).toEqual({ timezone: 'Asia/Tehran', source: 'plant', loading: false }));
    calls = stubV2Fetch(() => jsonResponse(422, errorBody('PLANT_TIMEZONE_MISSING', 'The plant has no time zone')));
    const missing = renderHook(() => usePlantTimezone(), { wrapper });
    await waitFor(() => expect(missing.result.current).toEqual({ timezone: 'UTC', source: 'utc-fallback', loading: false }));
  });

  it('a refused range reports its error (1.9 review fix 15)', async () => {
    calls = stubV2Fetch(() => jsonResponse(422, errorBody('NO_PUBLISHED_CALENDAR', 'Publish the site calendar first')));
    const { result } = renderHook(() => usePlantDayRange('2026-11-01', '2026-11-14'), { wrapper });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current).toMatchObject({ range: null, loading: false });
  });

  it('a new range keeps the previous answer until it arrives, so a page does not unmount at the day rollover (1.9 review fix 16)', async () => {
    serve('/v2/plant-clock', hdpeClockView({ range: RANGE }));
    const { result, rerender } = renderHook(({ to }: { to: string }) => usePlantDayRange('2026-11-01', to), { wrapper, initialProps: { to: '2026-11-14' } });
    await waitFor(() => expect(result.current.range?.toDate).toBe('2026-11-14'));
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    calls = stubV2Fetch(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => { await held; return jsonResponse(200, hdpeClockView({ range: { ...RANGE, toDate: '2026-11-15' } })); }));
    rerender({ to: '2026-11-15' });
    expect(result.current).toMatchObject({ range: { toDate: '2026-11-14' }, loading: false });
    release();
    await waitFor(() => expect(result.current.range?.toDate).toBe('2026-11-15'));
  });
});
