import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());

const { usePlantWindow } = await import('./use-plant-window');
const { useOperationFilters } = await import('../work-orders/use-operation-filters');

const wrapperAt = (path: string) => ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
const RANGE = { from: '2026-10-01T02:30:00.000Z', to: '2026-10-08T02:30:00.000Z' };

/** Filter race: react-router changes the location in a transition, so a second choice may come before the first shows. */
describe('reliability URL choices and the filter race', () => {
  it('a window chosen and then an asset drilled (standby "Log ↓") both stay', () => {
    const { result } = renderHook(() => ({ window: usePlantWindow(30, 'Asia/Tehran', true), other: useLatestSearchParams()[1], location: useLocation() }), {
      wrapper: wrapperAt('/master-data/standby-equipment?view=measures'),
    });
    act(() => {
      result.current.window.setRange(RANGE);
      result.current.other((latest) => {
        const next = new URLSearchParams(latest);
        next.set('assetId', 'a1');
        return next;
      });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('from')).toBe(RANGE.from);
    expect(params.get('assetId')).toBe('a1');
    expect(params.get('view')).toBe('measures');
  });

  it('work orders: "Show every stop" and an asset chosen one after the other both stay', () => {
    const { result } = renderHook(() => ({ filters: useOperationFilters(), location: useLocation() }), { wrapper: wrapperAt('/master-data/work-orders?eventId=e1') });
    act(() => {
      result.current.filters.set('eventId', '');
      result.current.filters.set('assetId', 'a1');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('eventId')).toBeNull();
    expect(params.get('assetId')).toBe('a1');
  });
});
