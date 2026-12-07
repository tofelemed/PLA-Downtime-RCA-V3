import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { plantClockReply } from '@/test/plant-clock-view';
import { jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import { rangeFromParams } from '@/features/integration-console/historian/use-historian-params';

const selection = { tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { useProductionDayParams, urlDatesOf, withPlantDays } = await import('./use-url-plant-days');

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);
const DATE_ONLY = new URLSearchParams('from=2026-11-01&to=2026-11-15&units=u1');

afterEach(() => vi.unstubAllGlobals());

describe('date-only address bounds on production-day pages (1.9 review fix 11)', () => {
  it('HDPE 06:00: ?from=2026-11-01&to=2026-11-15 reads 2026-11-01T02:30Z … 2026-11-16T02:30Z, whole production days', async () => {
    const calls = stubV2Fetch((call) => {
      const clock = plantClockReply(call.url);
      return clock ? jsonResponse(200, clock) : undefined;
    });
    const { result } = renderHook(() => useProductionDayParams(DATE_ONLY), { wrapper });
    await waitFor(() => expect(result.current.get('from')).toBe('2026-11-01T02:30:00.000Z'));
    expect(result.current.get('to')).toBe('2026-11-16T02:30:00.000Z');
    expect(result.current.get('units')).toBe('u1');
    expect(calls.some((call) => call.url.search === '?fromDate=2026-11-01&toDate=2026-11-15')).toBe(true);
  });

  it('only both date-only bounds in order are resolved; instants are left as they are', () => {
    expect(urlDatesOf(DATE_ONLY)).toEqual({ start: '2026-11-01', end: '2026-11-15' });
    expect(urlDatesOf(new URLSearchParams('from=2026-11-15&to=2026-11-01'))).toBeNull();
    const instants = new URLSearchParams('from=2026-11-01T02:30:00.000Z&to=2026-11-15T02:30:00.000Z');
    expect(urlDatesOf(instants)).toBeNull();
    expect(withPlantDays(instants, { from: 'x', to: 'y' })).toBe(instants);
  });

  it('the historian, a calendar view, reads a date-only bound as plant midnight in the zone it has (1.9 review fix 12)', () => {
    expect(rangeFromParams(DATE_ONLY, Date.parse('2026-11-20T08:00:00Z'), 'Asia/Tehran')).toEqual({
      from: '2026-10-31T20:30:00.000Z',
      to: '2026-11-14T20:30:00.000Z',
    });
  });
});
