import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';

vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());

const { useCapacityFilters } = await import('./use-capacity-filters');
const { useAnalyticsScope } = await import('../hooks/use-analytics-scope');

const WINDOW = 'from=2026-10-01T02:30:00.000Z&to=2026-10-08T02:30:00.000Z';
const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[`/pla-analytics/capacity-gap?${WINDOW}`]}>{children}</MemoryRouter>;

describe('capacity gap filters and the filter race', () => {
  it('a unit picked, products and the As of date chosen before the router shows the first all stay', () => {
    const { result } = renderHook(() => ({ scope: useAnalyticsScope({}), filters: useCapacityFilters(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.scope.change({ unitIds: ['u1'] });
      result.current.filters[1]({ productIds: ['pr1'] });
      result.current.filters[1]({ asOf: '2026-10-19' });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('units')).toBe('u1');
    expect(params.get('products')).toBe('pr1');
    expect(params.get('asOf')).toBe('2026-10-19');
  });
});
