import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { plantClockReply } from '@/test/plant-clock-view';
import { errorBody, jsonResponse, stubV2Fetch } from '@/test/v2-fetch';

const selection = { tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1' } };
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { usePickedPlantDays } = await import('./use-picked-plant-days');

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

afterEach(() => vi.unstubAllGlobals());

describe('usePickedPlantDays (1.8b, 1.9 review fix 15)', () => {
  it('a picked 1–14 Nov sends the server window of those production days', async () => {
    stubV2Fetch((call) => {
      const clock = plantClockReply(call.url);
      return clock ? jsonResponse(200, clock) : undefined;
    });
    const onWindow = vi.fn();
    const { result } = renderHook(() => usePickedPlantDays(onWindow), { wrapper });
    act(() => result.current.pick({ start: '2026-11-01', end: '2026-11-14' }));
    await waitFor(() => expect(onWindow).toHaveBeenCalledWith({ from: '2026-11-01T02:30:00.000Z', to: '2026-11-15T02:30:00.000Z' }));
    expect(result.current.refused).toBeNull();
  });

  it('a refused pick is reported and never applied', async () => {
    stubV2Fetch(() => jsonResponse(422, errorBody('NO_PUBLISHED_CALENDAR', 'Publish the site calendar first')));
    const onWindow = vi.fn();
    const { result } = renderHook(() => usePickedPlantDays(onWindow), { wrapper });
    act(() => result.current.pick({ start: '2026-11-01', end: '2026-11-14' }));
    await waitFor(() => expect(result.current.refused).toBeTruthy());
    expect(onWindow).not.toHaveBeenCalled();
  });
});
