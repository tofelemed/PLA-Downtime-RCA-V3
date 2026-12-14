import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { GlobalWindowProvider } from '@/features/ux-kit/global-window';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stepOfSpan } from '../model/dashboard-scope';
import { dashboardContext } from './dashboard-links';
import { reliabilityScope } from './reliability-model';
import { useDashboardScope } from './use-dashboard-scope';

type Selection = { organization?: { id: string }; tenant?: { id: string }; unit?: { id: string }; asset?: { id: string } } | null;
let selection: Selection = null;
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection }), useOptionalPlantSelection: () => ({ selection, loading: false }) }));
// the plant clock (month presets) is not answered here: the presets keep their rolling length
vi.mock('@/api/v2/queries/plant-clock', () => ({ usePlantClock: () => ({ clock: null, loading: false, error: null, refetch: () => undefined }) }));

const at = (entry: string) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[entry]}>
        <GlobalWindowProvider>{children}</GlobalWindowProvider>
      </MemoryRouter>
    );
  };
const wrapper = at('/?window=6m');

describe('useDashboardScope', () => {
  beforeEach(() => {
    selection = null;
    window.localStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it('rolls the window forward on an open page, with the reliability trend ending at the same instant', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-24T12:00:30Z'));
    selection = { tenant: { id: 't1' } };
    const { result } = renderHook(() => useDashboardScope(), { wrapper: at('/?window=7d') });
    const first = result.current.scope.to;
    expect(first).toBe('2026-10-24T12:01:00.000Z');
    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    expect(Date.parse(result.current.scope.to)).toBeGreaterThan(Date.parse(first));
    expect(reliabilityScope(result.current.scope, result.current.node).scope.to).toBe(result.current.scope.to);
  });

  it('takes a shared link ?window= into the header window, and the node from the selection as it moves asset to plant to unit', () => {
    const tenant = { id: 't1' };
    selection = { tenant, unit: { id: 'u1' }, asset: { id: 'a1' } };
    const { result, rerender } = renderHook(() => useDashboardScope(), { wrapper });
    expect(result.current.key).toBe('6m');
    expect(result.current.scope.trendBy).toBe('month');
    expect(result.current.node).toEqual({ unitId: 'u1', assetId: 'a1' });
    selection = { tenant };
    rerender();
    expect(result.current.node).toEqual({});
    expect(result.current.scope.unitIds).toEqual([]);
    selection = { tenant, unit: { id: 'u1' } };
    rerender();
    expect(result.current.node).toEqual({ unitId: 'u1' });
    expect(result.current.scope.unitIds).toEqual(['u1']);
  });

  it('reads the header custom range: exactly the picked production days, approved only, the step by its length, a dated label and context (round 3)', () => {
    window.localStorage.setItem('tf.global-window-custom', JSON.stringify({ from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', start: '2026-11-12', end: '2026-11-20' }));
    selection = { tenant: { id: 't1' }, unit: { id: 'u1' } };
    const { result } = renderHook(() => useDashboardScope(), { wrapper: at('/') });
    expect(result.current.scope).toMatchObject({ from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', approvedOnly: true, unitIds: ['u1'], trendBy: 'day' });
    expect(result.current.label).toBe('12 – 20 Nov 2026');
    expect(dashboardContext(result.current.scope)).toMatchObject({ from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z' });
    expect(stepOfSpan('2026-01-01T00:00:00.000Z', '2026-06-01T00:00:00.000Z')).toBe('month');
    expect(stepOfSpan('2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z')).toBe('shift');
  });

  it('is orgOnly when an organisation is chosen without a plant', () => {
    selection = { organization: { id: 'o1' } };
    expect(renderHook(() => useDashboardScope(), { wrapper }).result.current.orgOnly).toBe(true);
    selection = { organization: { id: 'o1' }, tenant: { id: 't1' } };
    expect(renderHook(() => useDashboardScope(), { wrapper }).result.current.orgOnly).toBe(false);
  });
});
