import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

// the scope reads the server plant clock (Task 1.8b) and its production days (1.9 review fix 11)
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());

const { useAnalyticsScope } = await import('./use-analytics-scope');
const { useChronicGroup } = await import('../reports/use-report-own-params');
type AnalyticsScopeDefaults = import('./use-analytics-scope').AnalyticsScopeDefaults;

const WINDOW = 'from=2026-10-01T02:30:00.000Z&to=2026-10-08T02:30:00.000Z';

function scopeAt(search: string, defaults: AnalyticsScopeDefaults) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[`/pla-analytics${search}`]}>{children}</MemoryRouter>;
  return renderHook(() => ({ state: useAnalyticsScope(defaults), location: useLocation() }), { wrapper });
}

/** Owner D16 answer 0.4: the band starts from the header's unit when the URL has none; after that the band is the authority. */
describe('useAnalyticsScope and the header unit (owner D16, 0.4)', () => {
  it('a fresh arrival (no units, no window in the URL) starts from the header unit and writes it to the URL once', () => {
    const { result } = scopeAt('', { startUnitIds: ['u2'] });
    expect(result.current.state.scope.unitIds).toEqual(['u2']);
    expect(new URLSearchParams(result.current.location.search).get('units')).toBe('u2');
  });

  it('an explicit units= in the URL wins over the header unit', () => {
    const { result } = scopeAt(`?${WINDOW}&units=u1`, { startUnitIds: ['u2'] });
    expect(result.current.state.scope.unitIds).toEqual(['u1']);
  });

  it('a link that already carries the window (a tab switch, a shared link) keeps its own units: "All units" stays all', () => {
    const { result } = scopeAt(`?${WINDOW}`, { startUnitIds: ['u2'] });
    expect(result.current.state.scope.unitIds).toEqual([]);
  });

  it('while the header selection is still loading, the URL is not written yet', () => {
    const { result } = scopeAt('', { startUnitIds: undefined, pending: true });
    expect(result.current.location.search).toBe('');
  });

  it('without a header unit the scope is every unit, as before', () => {
    const { result } = scopeAt('', {});
    expect(result.current.state.scope.unitIds).toEqual([]);
    expect(new URLSearchParams(result.current.location.search).get('from')).not.toBeNull();
  });
});

describe('useAnalyticsScope and the filter race', () => {
  it('two scope changes made before the router shows the first (a transition) both stay, with a report view chosen between', () => {
    const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[`/pla-analytics?${WINDOW}&view=chronic`]}>{children}</MemoryRouter>;
    const { result } = renderHook(() => ({ state: useAnalyticsScope({}), own: useChronicGroup(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.state.change({ unitIds: ['u1'] });
      result.current.own.setGroupBy('asset');
      result.current.state.change({ approvedOnly: true });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('units')).toBe('u1');
    expect(params.get('groupBy')).toBe('asset');
    expect(params.get('approved')).toBe('1');
    expect(params.get('view')).toBe('chronic');
  });

  it('review: Approved only switched on and off again in one transition ends off', () => {
    const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[`/pla-analytics?${WINDOW}`]}>{children}</MemoryRouter>;
    const { result } = renderHook(() => ({ state: useAnalyticsScope({}), location: useLocation() }), { wrapper });
    act(() => {
      result.current.state.change({ unitIds: ['u1'] });
      result.current.state.change({ approvedOnly: true });
      result.current.state.change({ approvedOnly: false });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('approved')).toBeNull();
    expect(params.get('units')).toBe('u1');
  });
});
