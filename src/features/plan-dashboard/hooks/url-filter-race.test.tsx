import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';

vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());

const { usePeriodSelection } = await import('./use-period-selection');
const { usePeriodGridParams } = await import('./use-period-grid-params');

const PLAN = { from: '2026-10-01T02:30:00.000Z', to: '2026-11-01T02:30:00.000Z' };
const wrapperAt = (path: string) => ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;

/** Filter race: react-router changes the location in a transition, so a second choice may come before the first shows. */
describe('plan dashboard URL choices and the filter race', () => {
  it('the period page: revision and ledger chosen one after the other both stay', () => {
    const { result } = renderHook(() => ({ selection: usePeriodSelection(), location: useLocation() }), { wrapper: wrapperAt('/plans/p1/periods/x?from=grid') });
    act(() => {
      result.current.selection.onView('approved');
      result.current.selection.onLedger('capacity');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('view')).toBe('approved');
    expect(params.get('ledger')).toBe('capacity');
    expect(params.get('from')).toBe('grid');
  });

  it('the plan grid: a state and a residual filter chosen one after the other both stay', () => {
    const { result } = renderHook(() => ({ grid: usePeriodGridParams(PLAN, 'Asia/Tehran'), location: useLocation() }), { wrapper: wrapperAt('/plans/p1?view=list') });
    act(() => {
      result.current.grid.onParam('state', 'approved');
      result.current.grid.onParam('residual', 'above');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('state')).toBe('approved');
    expect(params.get('residual')).toBe('above');
    expect(params.get('view')).toBe('list');
  });
});
